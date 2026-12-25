import re
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status

from ..core.config import settings
from ..core.ratelimit import SlidingWindowLimiter, too_many
from ..core.security import (
    check_password,
    clear_session_cookie,
    client_ip,
    issue_token,
    require_admin,
    require_csrf_header,
    set_session_cookie,
)
from ..dependencies import inventory_repo, links_repo, news_repo, proofs_repo, registrations_repo, tickets_repo
from ..repositories import (
    InventoryRepository,
    LinkRepository,
    NewsRepository,
    ProofRepository,
    RegistrationRepository,
    TicketRepository,
)
from ..repositories.tickets import APPROVABLE, CHECKED_IN, DECLINED, HOLDS_SEAT, PENDING, REVOKED, VALID
from ..schemas import (
    ROLES,
    CapacityIn,
    CheckInOut,
    CodesIn,
    LinkIn,
    LinkOut,
    LinkUpdate,
    LoginIn,
    NewsIn,
    NewsOut,
    NewsUpdate,
    RegistrationOut,
    TicketOut,
    TicketStatusIn,
    TicketSummary,
)
from ..utils import not_found
from .crud import crud_router

PREFIX = "/api/admin"
protected = [Depends(require_admin)]

window = settings.login_window_minutes * 60
# Per visitor, plus an overall cap so rotating IP addresses can't bypass the limit.
failed_by_ip = SlidingWindowLimiter(settings.login_max_attempts, window)
failed_total = SlidingWindowLimiter(settings.login_max_attempts * 6, window)

auth_router = APIRouter(prefix=PREFIX, tags=["admin"])


@auth_router.post("/login", dependencies=[Depends(require_csrf_header)])
def login(data: LoginIn, request: Request, response: Response):
    if not settings.admin_password:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "ADMIN_PASSWORD is not set on the server.")

    ip = client_ip(request)
    wait = max(failed_by_ip.retry_after(ip), failed_total.retry_after("all"))
    if wait:
        raise too_many(wait, "Too many failed sign-in attempts.")

    if not check_password(data.password):
        failed_by_ip.hit(ip)
        failed_total.hit("all")
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Wrong password.")

    failed_by_ip.reset(ip)
    set_session_cookie(response, issue_token())
    return {"ok": True}


@auth_router.post("/logout", dependencies=[Depends(require_csrf_header)])
def logout(response: Response):
    clear_session_cookie(response)
    return {"ok": True}


@auth_router.get("/session")
def session(claims: dict = Depends(require_admin)):
    return {"ok": True, "expires_at": claims["iat"] + settings.token_ttl_hours * 3600}


summary_router = APIRouter(prefix=PREFIX, tags=["admin"], dependencies=protected)


@summary_router.get("/summary")
def summary(
    regs: RegistrationRepository = Depends(registrations_repo),
    news: NewsRepository = Depends(news_repo),
    tickets: TicketRepository = Depends(tickets_repo),
    inventory: InventoryRepository = Depends(inventory_repo),
):
    seats = inventory.availability(ROLES)
    return {
        "capacity": seats["capacity"],
        "sold": seats["sold"],
        "sold_out": seats["sold_out"],
        "registrations": regs.count(),
        "news": news.count(),
        "published": news.count({"published": True}),
        "by_role": regs.count_by("role"),
        "tickets": tickets.count(),
        "checked_in": tickets.count({"status": CHECKED_IN}),
        "pending": tickets.count({"status": PENDING}),
    }


registrations_router = crud_router(
    name="registrations",
    label="Registration",
    repo=registrations_repo,
    out_schema=RegistrationOut,
    actions=("list", "get", "delete"),
    csv_columns=[
        "id", "full_name", "email", "phone", "institution", "role", "message",
        "link_name", "payment_method", "payment_reference", "payment_amount", "created_at",
    ],
    prefix=PREFIX,
    tags=["admin"],
    dependencies=protected,
)

news_router = crud_router(
    name="news",
    label="Post",
    repo=news_repo,
    out_schema=NewsOut,
    create_schema=NewsIn,
    update_schema=NewsUpdate,
    prefix=PREFIX,
    tags=["admin"],
    dependencies=protected,
)

tickets_router = crud_router(
    name="tickets",
    label="Ticket",
    repo=tickets_repo,
    out_schema=TicketSummary,
    actions=("list",),
    csv_columns=[
        "ref", "full_name", "email", "phone", "institution", "role",
        "status", "checked_in_at", "scan_count", "last_scan_at", "created_at",
    ],
    prefix=PREFIX,
    tags=["admin"],
    dependencies=protected,
)

# ---------- scanning at the gate ----------
scan_router = APIRouter(prefix=f"{PREFIX}/tickets", tags=["admin"], dependencies=protected)


def _found(ticket):
    if not ticket:
        raise not_found("Ticket")
    return ticket


@scan_router.get("/code/{code}", response_model=TicketOut)
def scan_ticket(code: str, request: Request, tickets: TicketRepository = Depends(tickets_repo)):
    """Opened when staff scan a QR: shows the holder and logs the scan."""
    return _found(tickets.record_view(code, client_ip(request)))


@scan_router.post("/code/{code}/check-in", response_model=CheckInOut)
def check_in(code: str, request: Request, tickets: TicketRepository = Depends(tickets_repo)):
    ticket, admitted = tickets.check_in(code, client_ip(request))
    return {"admitted": admitted, "ticket": _found(ticket)}


@scan_router.post("/code/{code}/status", response_model=TicketOut)
def set_ticket_status(
    code: str,
    data: TicketStatusIn,
    request: Request,
    tickets: TicketRepository = Depends(tickets_repo),
    inventory: InventoryRepository = Depends(inventory_repo),
):
    """Undo a check-in (valid), cancel a ticket (revoked: its seat goes back on sale) or restore it."""
    current = _found(tickets.by_code(code))
    if current["status"] in APPROVABLE:
        raise HTTPException(status.HTTP_409_CONFLICT, "This registration isn't approved yet. Approve or decline it instead.")
    if data.status == REVOKED and current["status"] in HOLDS_SEAT:
        inventory.release(current["role"])
    elif data.status == VALID and current["status"] == REVOKED and not inventory.reserve(current["role"]):
        raise HTTPException(status.HTTP_409_CONFLICT, f"No {current['role']} seats left to restore this ticket.")
    return _found(tickets.set_status(code, data.status, client_ip(request)))


# ---------- approval ----------
def _approve_one(code: str, ip: str, tickets: TicketRepository, inventory: InventoryRepository):
    """Approve a registration: take a seat, then make the QR usable. Raises 404/409 with a reason."""
    current = _found(tickets.by_code(code))
    if current["status"] not in APPROVABLE:
        raise HTTPException(status.HTTP_409_CONFLICT, f"{current['full_name']} is already approved.")
    if not inventory.reserve(current["role"]):
        raise HTTPException(status.HTTP_409_CONFLICT, f"No {current['role']} seats left. Raise the capacity first.")
    ticket = tickets.approve(code, ip)
    if not ticket:  # another admin handled it at the same moment
        inventory.release(current["role"])
        raise HTTPException(status.HTTP_409_CONFLICT, f"{current['full_name']} was just handled by someone else.")
    return ticket


@scan_router.post("/code/{code}/approve", response_model=TicketOut)
def approve_ticket(
    code: str,
    request: Request,
    tickets: TicketRepository = Depends(tickets_repo),
    inventory: InventoryRepository = Depends(inventory_repo),
):
    """Approve one registration: the student's link now shows their QR ticket."""
    return _approve_one(code, client_ip(request), tickets, inventory)


@scan_router.post("/code/{code}/decline", response_model=TicketOut)
def decline_ticket(code: str, request: Request, tickets: TicketRepository = Depends(tickets_repo)):
    current = _found(tickets.by_code(code))
    if current["status"] != PENDING:
        raise HTTPException(status.HTTP_409_CONFLICT, "Only registrations waiting for approval can be declined.")
    return _found(tickets.decline(code, client_ip(request)))


@scan_router.post("/approve-many")
def approve_many(
    data: CodesIn,
    request: Request,
    tickets: TicketRepository = Depends(tickets_repo),
    inventory: InventoryRepository = Depends(inventory_repo),
):
    """Approve several at once."""
    ip = client_ip(request)
    approved, failed = [], []
    for code in dict.fromkeys(data.codes):  # de-duplicate, keep order
        try:
            approved.append(_approve_one(code, ip, tickets, inventory)["code"])
        except HTTPException as exc:
            failed.append({"code": code, "reason": exc.detail})
    return {"approved": approved, "failed": failed}


@scan_router.post("/issue-missing")
def issue_missing(
    regs: RegistrationRepository = Depends(registrations_repo),
    tickets: TicketRepository = Depends(tickets_repo),
    inventory: InventoryRepository = Depends(inventory_repo),
):
    """Create a (pending) ticket for everyone who registered before tickets existed; approve them as usual."""
    have = {t["registration_id"] for t in tickets.collection.find({}, {"registration_id": 1})}
    issued = 0
    for reg in reversed(regs.find()):  # oldest registration first
        if reg["id"] not in have:
            tickets.issue(reg)
            issued += 1
    return {"issued": issued}


# ---------- sales & gate tracking ----------
def _sold_by_role(tickets: TicketRepository):
    rows = tickets.collection.aggregate(
        [{"$match": {"status": {"$in": list(HOLDS_SEAT)}}}, {"$group": {"_id": "$role", "n": {"$sum": 1}}}]
    )
    return {r["_id"]: r["n"] for r in rows}


def _stats(tickets: TicketRepository, inventory: InventoryRepository):
    seats = inventory.availability(ROLES)
    by_role_status = {}
    for row in tickets.collection.aggregate(
        [{"$group": {"_id": {"role": "$role", "status": "$status"}, "n": {"$sum": 1}}}]
    ):
        by_role_status.setdefault(row["_id"]["role"], {})[row["_id"]["status"]] = row["n"]

    per_role = []
    for role in ROLES:
        counts = by_role_status.get(role, {})
        per_role.append({
            "role": role,
            **seats["per_role"][role],
            "checked_in": counts.get(CHECKED_IN, 0),
            "not_arrived": counts.get(VALID, 0),
            "cancelled": counts.get(REVOKED, 0),
            "pending": counts.get(PENDING, 0),
        })

    totals = {
        s: sum(c.get(s, 0) for c in by_role_status.values()) for s in (PENDING, DECLINED, VALID, CHECKED_IN, REVOKED)
    }
    refused = next(iter(tickets.collection.aggregate([
        {"$unwind": "$scans"}, {"$match": {"scans.action": "rejected"}}, {"$count": "n"},
    ])), {"n": 0})["n"]
    scan_total = next(iter(tickets.collection.aggregate([
        {"$group": {"_id": None, "n": {"$sum": "$scan_count"}}},
    ])), {"n": 0})["n"]

    # Arrivals per hour (UTC hour buckets; the admin panel shows them in local time).
    arrivals = {}
    for t in tickets.collection.find({"status": CHECKED_IN}, {"checked_in_at": 1}):
        at = t.get("checked_in_at")
        if at:
            hour = at.replace(minute=0, second=0, microsecond=0).isoformat()
            arrivals[hour] = arrivals.get(hour, 0) + 1

    active = totals[VALID] + totals[CHECKED_IN]
    return {
        "capacity": seats["capacity"],
        "sold": seats["sold"],
        "remaining": seats["remaining"],
        "sold_out": seats["sold_out"],
        "checked_in": totals[CHECKED_IN],
        "not_arrived": totals[VALID],
        "cancelled": totals[REVOKED],
        "pending": totals[PENDING],
        "declined": totals[DECLINED],
        "attendance_rate": round(totals[CHECKED_IN] / active * 100) if active else 0,
        "scans_total": scan_total,
        "tickets_scanned": tickets.count({"scan_count": {"$gt": 0}}),
        "refused_at_gate": refused,
        "per_role": per_role,
        "arrivals_by_hour": [{"hour": h, "count": n} for h, n in sorted(arrivals.items())],
    }


@scan_router.get("/stats")
def ticket_stats(
    tickets: TicketRepository = Depends(tickets_repo),
    inventory: InventoryRepository = Depends(inventory_repo),
):
    return _stats(tickets, inventory)


@scan_router.put("/capacity")
def set_capacity(
    data: CapacityIn,
    tickets: TicketRepository = Depends(tickets_repo),
    inventory: InventoryRepository = Depends(inventory_repo),
):
    """Set seats on sale; counters are re-synced from the tickets so they can never drift."""
    inventory.configure(data.total, data.per_role)
    inventory.recount(_sold_by_role(tickets))
    return _stats(tickets, inventory)


# ---------- registration links ----------
links_router = APIRouter(prefix=PREFIX, tags=["admin"], dependencies=protected)


@links_router.get("/links", response_model=List[LinkOut])
def list_links(links: LinkRepository = Depends(links_repo)):
    return links.with_stats()


@links_router.post("/links", response_model=LinkOut, status_code=status.HTTP_201_CREATED)
def create_link(data: LinkIn, links: LinkRepository = Depends(links_repo)):
    """Generate a new registration link (the admin panel copies it straight away)."""
    return links.create(data.model_dump())


@links_router.patch("/links/{link_id}", response_model=LinkOut)
def update_link(link_id: str, data: LinkUpdate, links: LinkRepository = Depends(links_repo)):
    link = links.update(link_id, data.model_dump(exclude_unset=True))
    if not link:
        raise not_found("Link")
    return link


@links_router.delete("/links/{link_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_link(link_id: str, links: LinkRepository = Depends(links_repo)):
    link = links.get(link_id)
    if not link:
        raise not_found("Link")
    if link.get("used"):
        raise HTTPException(status.HTTP_409_CONFLICT, "People registered through this link. Close it instead of deleting.")
    links.delete(link_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@links_router.get("/registrations/{registration_id}/payment-proof")
def payment_proof(registration_id: str, proofs: ProofRepository = Depends(proofs_repo)):
    """The student's payment screenshot, for admins only (never cached, never run as a page)."""
    proof = proofs.get(registration_id) if re.fullmatch(r"[0-9a-f]{24}", registration_id) else None
    if not proof:
        raise not_found("Payment proof")
    return Response(
        bytes(proof["data"]),
        media_type=proof["content_type"],
        headers={"Content-Disposition": "inline", "Cache-Control": "no-store"},
    )


routers = [links_router, auth_router, summary_router, registrations_router, news_router, scan_router, tickets_router]
