from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from pymongo.errors import DuplicateKeyError

from ..core.ratelimit import SlidingWindowLimiter, rate_limit
from ..core.security import client_ip
from ..dependencies import inventory_repo, links_repo, news_repo, proofs_repo, registrations_repo, tickets_repo
from ..repositories import (
    InventoryRepository,
    LinkRepository,
    NewsRepository,
    ProofRepository,
    RegistrationRepository,
    TicketRepository,
)
from ..repositories.inventory import LOW_STOCK
from ..schemas import PAYMENT_METHODS, ROLES, LinkPublic, NewsOut, RegistrationIn, TicketLookupIn, TicketPublic, decode_proof
from ..utils import not_found

router = APIRouter(prefix="/api", tags=["public"])

DUPLICATE = "This email is already registered for RYZ'27."

# Students often share one campus Wi-Fi address, so allow bursts; admin approval stops spam getting tickets.
registration_limiter = SlidingWindowLimiter(max_hits=20, window_seconds=600)
registration_limit = rate_limit(
    registration_limiter,
    client_ip,
    "Too many registrations from this connection.",
)

lookup_limiter = SlidingWindowLimiter(max_hits=10, window_seconds=600)
lookup_limit = rate_limit(lookup_limiter, client_ip, "Too many status checks from this connection.")

ticket_limit = rate_limit(
    SlidingWindowLimiter(max_hits=60, window_seconds=600),
    client_ip,
    "Too many ticket look-ups from this connection.",
)


@router.get("/health")
def health():
    from ..core import database

    return {"ok": True, "database": database.status()}


@router.get("/roles")
def roles():
    return ROLES


@router.get("/links/{token}", response_model=LinkPublic, dependencies=[Depends(ticket_limit)])
def registration_link(token: str, links: LinkRepository = Depends(links_repo)):
    """Opened by the student: what this link is for and how to pay."""
    link = links.by_token(token) if 8 <= len(token) <= 40 else None
    if not link:
        raise not_found("Registration link")
    reason = links.closed_reason(link)
    return {**link, "open": not reason, "reason": reason}


@router.get("/payment-methods")
def payment_methods():
    return PAYMENT_METHODS


@router.get("/availability")
def availability(inventory: InventoryRepository = Depends(inventory_repo)):
    """Which passes are still on sale. Exact numbers are only shown when few are left."""
    data = inventory.availability(ROLES)
    hide = lambda n: n if n is not None and n <= LOW_STOCK else None  # noqa: E731
    return {
        "sold_out": data["sold_out"],
        "remaining": hide(data["remaining"]),
        "roles": {r: {"sold_out": v["sold_out"], "remaining": hide(v["remaining"])} for r, v in data["per_role"].items()},
    }


@router.post("/registrations", status_code=status.HTTP_201_CREATED, dependencies=[Depends(registration_limit)])
def register(
    data: RegistrationIn,
    repo: RegistrationRepository = Depends(registrations_repo),
    tickets: TicketRepository = Depends(tickets_repo),
    inventory: InventoryRepository = Depends(inventory_repo),
    links: LinkRepository = Depends(links_repo),
    proofs: ProofRepository = Depends(proofs_repo),
):
    if data.website:
        return {"ok": True}

    link = links.by_token(data.link)
    reason = links.closed_reason(link)
    if reason:
        raise HTTPException(status.HTTP_403_FORBIDDEN, reason)
    if data.role not in link["roles"]:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"This link is not for {data.role} passes.")
    if repo.email_taken(data.email):
        raise HTTPException(status.HTTP_409_CONFLICT, DUPLICATE)
    if repo.reference_used(data.payment_reference):
        raise HTTPException(status.HTTP_409_CONFLICT, "This transaction ID has already been used for another registration.")
    # Seats are only taken when an admin approves; stop sign-ups once a pass is full.
    if inventory.availability([data.role])["per_role"][data.role]["sold_out"]:
        raise HTTPException(status.HTTP_409_CONFLICT, f"Sorry, {data.role} passes for RYZ'27 are sold out.")
    if not links.claim(link):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This registration link is full.")

    content_type, image = decode_proof(data.payment_proof)
    record = {
        **data.model_dump(exclude={"website", "link", "payment_proof"}),
        "link_id": link["id"],
        "link_name": link["name"],
        "payment_amount": link.get("fee_amount"),
        "has_payment_proof": True,
    }
    try:
        registration = repo.create(record)
    except DuplicateKeyError:
        links.release(link["id"])
        raise HTTPException(status.HTTP_409_CONFLICT, DUPLICATE)
    proofs.save(registration["id"], content_type, image)
    ticket = tickets.issue(registration)
    return {"ok": True, "ticket": {"code": ticket["code"], "ref": ticket["ref"], "status": ticket["status"]}}


@router.get("/tickets/{code}", response_model=TicketPublic, dependencies=[Depends(ticket_limit)])
def public_ticket(code: str, tickets: TicketRepository = Depends(tickets_repo)):
    """The holder's own ticket page. Shows name, role and status only, never contact details."""
    ticket = tickets.by_code(code)
    if not ticket:
        raise not_found("Ticket")
    return ticket


@router.get("/news", response_model=List[NewsOut])
def public_news(repo: NewsRepository = Depends(news_repo)):
    return repo.published()


NOT_FOUND_LOOKUP = "No registration matches that email and transaction ID. Check both and try again."


@router.post("/tickets/lookup", response_model=TicketPublic, dependencies=[Depends(lookup_limit)])
def lookup_ticket(
    data: TicketLookupIn,
    repo: RegistrationRepository = Depends(registrations_repo),
    tickets: TicketRepository = Depends(tickets_repo),
):
    """'Check your status' on the registration page. Needs email AND transaction ID, so nobody can
    look up someone else's ticket with just their email."""
    email = data.email.strip().lower()
    reference = data.payment_reference.strip().upper()
    found = repo.find({"email": email, "payment_reference": reference}, limit=1)
    ticket = tickets.for_registration(found[0]["id"]) if found else None
    if not ticket:
        raise HTTPException(status.HTTP_404_NOT_FOUND, NOT_FOUND_LOOKUP)
    return ticket
