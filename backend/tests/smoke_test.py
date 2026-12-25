"""End-to-end API check against an in-memory MongoDB (mongomock). Run: python tests/smoke_test.py"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ["ADMIN_PASSWORD"] = "test-password-123"
os.environ["SECRET_KEY"] = "test-secret"
os.environ["COOKIE_SECURE"] = "false"  # the test client talks plain http

import mongomock  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.core import database  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.main import create_app  # noqa: E402

database.connect(mongomock.MongoClient(tz_aware=True))
app = create_app(connect_db=False)
client = TestClient(app)
CSRF = {"X-Requested-With": "ryz-admin"}


def check(label, resp, expected):
    ok = resp.status_code == expected
    print(f"{'PASS' if ok else 'FAIL'}  {label}: {resp.status_code}")
    if not ok:
        print("      ", resp.text[:300])
        sys.exit(1)
    return resp


from itertools import count  # noqa: E402

from app.repositories import LinkRepository  # noqa: E402

# 1x1 PNG: a real image, as the payment screenshot
PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII="
LINK = LinkRepository(database.get_db()).create(
    {"name": "IUB Batch 1", "roles": ["Attendee", "Volunteer", "Performer / Talent", "Sponsor / Partner"],
     "fee_amount": 1500, "payment_details": "JazzCash 0300-0000000 (RYZ)", "max_registrations": None, "active": True}
)
_txn = count(1000)


def reg():
    """A valid registration through the test link, with a fresh transaction ID each time."""
    return {
        "full_name": "Test User",
        "email": "Test@Example.com",
        "phone": "+92 300 1234567",
        "institution": "IUB",
        "role": "Volunteer",
        "link": LINK["token"],
        "payment_method": "JazzCash",
        "payment_reference": f"TXN{next(_txn)}",
        "payment_proof": PNG,
    }

# ---------- public ----------
health = check("health", client.get("/api/health"), 200)
for h in ("X-Content-Type-Options", "X-Frame-Options", "Content-Security-Policy", "Strict-Transport-Security"):
    assert h in health.headers, f"missing security header {h}"
assert "server" not in {k.lower() for k in health.headers}
print("PASS  security headers present")

check("roles", client.get("/api/roles"), 200)
first = check("register", client.post("/api/registrations", json=reg()), 201).json()
assert first["ticket"]["code"] and first["ticket"]["ref"].startswith("RYZ27-"), first
assert first["ticket"]["status"] == "pending", first
TICKET = first["ticket"]["code"]
print("PASS  registration issues a ticket, waiting for approval")
check("duplicate email", client.post("/api/registrations", json={**reg(), "email": "test@example.com"}), 409)
check("invalid input", client.post("/api/registrations", json={**reg(), "email": "nope", "phone": "1"}), 422)
check("bad role", client.post("/api/registrations", json={**reg(), "email": "a@b.co", "role": "King"}), 422)
check(
    "operator injection rejected",
    client.post("/api/registrations", json={**reg(), "email": {"$ne": None}}),
    422,
)
check("honeypot ignored", client.post("/api/registrations", json={**reg(), "email": "bot@b.co", "website": "x"}), 201)
FORMULA_TICKET = check(
    "formula name",
    client.post("/api/registrations", json={**reg(), "email": "f@b.co", "full_name": "=HYPERLINK(1)"}),
    201,
).json()["ticket"]["code"]
mine = check("public ticket page", client.get(f"/api/tickets/{TICKET}"), 200).json()
assert mine["full_name"] == "Test User" and "email" not in mine and "phone" not in mine, mine
assert mine["status"] == "pending", mine
check("public ticket bad code", client.get("/api/tickets/<script>"), 404)
check("public ticket unknown code", client.get("/api/tickets/" + "A" * 24), 404)
check("oversized registration (>3 MB)", client.post("/api/registrations", content=b"x" * (3 * 1024 * 1024 + 10), headers={"Content-Type": "application/json"}), 413)
check("oversized body elsewhere (>64 KB)", client.post("/api/admin/login", content=b"x" * 70000, headers={"Content-Type": "application/json"}), 413)

# ---------- auth ----------
check("admin without session", client.get("/api/admin/registrations", headers=CSRF), 401)
check("scan without session", client.get(f"/api/admin/tickets/code/{TICKET}", headers=CSRF), 401)
check("check-in without session", client.post(f"/api/admin/tickets/code/{TICKET}/check-in", headers=CSRF), 401)
check("login without CSRF header", client.post("/api/admin/login", json={"password": "test-password-123"}), 403)
check("wrong password", client.post("/api/admin/login", json={"password": "nope"}, headers=CSRF), 401)

resp = check("login", client.post("/api/admin/login", json={"password": "test-password-123"}, headers=CSRF), 200)
assert "token" not in resp.json(), "token must never be sent to page scripts"
cookie = resp.headers["set-cookie"].lower()
for flag in ("httponly", "samesite=strict", "path=/", "max-age="):
    assert flag in cookie, f"cookie missing {flag}: {cookie}"
token = client.cookies.get(settings.cookie_name)
assert token and "admin" not in token, "token must be encrypted, not readable"
print("PASS  session cookie is HttpOnly, SameSite=Strict and encrypted")

check("session", client.get("/api/admin/session", headers=CSRF), 200)
check("admin call without CSRF header", client.get("/api/admin/news"), 403)
attacker = TestClient(app)
attacker.cookies.set(settings.cookie_name, token[:-4] + "AAAA")
check("tampered token", attacker.get("/api/admin/news", headers=CSRF), 401)

regs = check("list registrations", client.get("/api/admin/registrations", headers=CSRF), 200).json()
assert len(regs) == 2, regs  # honeypot submission was not stored
assert regs[0]["created_at"].endswith("Z") or "+00:00" in regs[0]["created_at"], regs[0]["created_at"]
assert check("no-store on admin", client.get("/api/admin/summary", headers=CSRF), 200).headers["cache-control"] == "no-store"
check("get registration", client.get(f"/api/admin/registrations/{regs[0]['id']}", headers=CSRF), 200)
check("get missing", client.get("/api/admin/registrations/000000000000000000000000", headers=CSRF), 404)
check("get bad id", client.get("/api/admin/registrations/not-an-id", headers=CSRF), 404)

csv_text = check("export csv", client.get("/api/admin/registrations.csv", headers=CSRF), 200).text
assert "'=HYPERLINK(1)" in csv_text and "'+92 300" in csv_text, csv_text

post = check(
    "create news",
    client.post("/api/admin/news", json={"title": "Registrations open", "body": "Now open."}, headers=CSRF),
    201,
).json()
draft = check(
    "create draft",
    client.post("/api/admin/news", json={"title": "Draft", "body": "Hidden", "published": False}, headers=CSRF),
    201,
).json()
public = check("public news", client.get("/api/news"), 200).json()
assert [p["id"] for p in public] == [post["id"]], public

updated = check(
    "publish draft", client.patch(f"/api/admin/news/{draft['id']}", json={"published": True}, headers=CSRF), 200
).json()
assert updated["published"] is True and updated["title"] == "Draft"
assert len(client.get("/api/news").json()) == 2

summary = check("summary", client.get("/api/admin/summary", headers=CSRF), 200).json()
assert summary == {
    "registrations": 2, "news": 2, "published": 2, "by_role": {"Volunteer": 2}, "tickets": 2, "checked_in": 0,
    "capacity": None, "sold": 0, "sold_out": False, "pending": 2,
}, summary

# ---------- tickets / QR scanning ----------
tlist = check("list tickets", client.get("/api/admin/tickets", headers=CSRF), 200).json()
assert len(tlist) == 2 and "scans" not in tlist[0], tlist
seen = check("scan ticket", client.get(f"/api/admin/tickets/code/{TICKET}", headers=CSRF), 200).json()
assert seen["email"] == "test@example.com" and seen["status"] == "pending" and seen["scans"][-1]["action"] == "viewed"
early = check("check in before approval", client.post(f"/api/admin/tickets/code/{TICKET}/check-in", headers=CSRF), 200).json()
assert early["admitted"] is False and early["ticket"]["status"] == "pending"
print("PASS  unapproved ticket is refused at the gate")
check("cancel before approval", client.post(f"/api/admin/tickets/code/{TICKET}/status", json={"status": "revoked"}, headers=CSRF), 409)
check("approve without session", TestClient(app).post(f"/api/admin/tickets/code/{TICKET}/approve", headers=CSRF), 401)
ok_t = check("approve", client.post(f"/api/admin/tickets/code/{TICKET}/approve", headers=CSRF), 200).json()
assert ok_t["status"] == "valid" and ok_t["approved_at"] and ok_t["scans"][-1]["action"] == "approved"
assert client.get(f"/api/tickets/{TICKET}").json()["status"] == "valid"
check("approve twice", client.post(f"/api/admin/tickets/code/{TICKET}/approve", headers=CSRF), 409)
check("decline approved", client.post(f"/api/admin/tickets/code/{TICKET}/decline", headers=CSRF), 409)
dec = check("decline", client.post(f"/api/admin/tickets/code/{FORMULA_TICKET}/decline", headers=CSRF), 200).json()
assert dec["status"] == "declined"
assert client.post(f"/api/admin/tickets/code/{FORMULA_TICKET}/check-in", headers=CSRF).json()["admitted"] is False
bulk = check("approve many", client.post("/api/admin/tickets/approve-many", json={"codes": [FORMULA_TICKET, TICKET, "C" * 24]}, headers=CSRF), 200).json()
assert bulk["approved"] == [FORMULA_TICKET] and len(bulk["failed"]) == 2, bulk
assert client.get("/api/admin/summary", headers=CSRF).json()["sold"] == 2
print("PASS  approve / decline / bulk approve take seats correctly")
check("scan unknown ticket", client.get("/api/admin/tickets/code/" + "B" * 24, headers=CSRF), 404)
first_in = check("check in", client.post(f"/api/admin/tickets/code/{TICKET}/check-in", headers=CSRF), 200).json()
assert first_in["admitted"] is True and first_in["ticket"]["status"] == "checked_in" and first_in["ticket"]["checked_in_at"]
again = check("check in twice", client.post(f"/api/admin/tickets/code/{TICKET}/check-in", headers=CSRF), 200).json()
assert again["admitted"] is False and again["ticket"]["scans"][-1]["action"] == "rejected"
print("PASS  a ticket can only be used once")
assert client.get("/api/admin/summary", headers=CSRF).json()["checked_in"] == 1
reset = check("undo check-in", client.post(f"/api/admin/tickets/code/{TICKET}/status", json={"status": "valid"}, headers=CSRF), 200).json()
assert reset["status"] == "valid" and reset["checked_in_at"] is None
check("revoke", client.post(f"/api/admin/tickets/code/{TICKET}/status", json={"status": "revoked"}, headers=CSRF), 200)
assert client.post(f"/api/admin/tickets/code/{TICKET}/check-in", headers=CSRF).json()["admitted"] is False
print("PASS  revoked ticket is refused")
check("bad status", client.post(f"/api/admin/tickets/code/{TICKET}/status", json={"status": "checked_in"}, headers=CSRF), 422)
check("restore", client.post(f"/api/admin/tickets/code/{TICKET}/status", json={"status": "valid"}, headers=CSRF), 200)
tcsv = check("export tickets csv", client.get("/api/admin/tickets.csv", headers=CSRF), 200).text
assert "RYZ27-" in tcsv and "'=HYPERLINK(1)" in tcsv
assert check("issue missing (none)", client.post("/api/admin/tickets/issue-missing", headers=CSRF), 200).json()["issued"] == 0
database.get_db().registrations.insert_one({**reg(), "email": "old@b.co", "message": "", "created_at": __import__("datetime").datetime.now(), "updated_at": __import__("datetime").datetime.now()})
assert client.post("/api/admin/tickets/issue-missing", headers=CSRF).json()["issued"] == 1
print("PASS  older registrations get tickets")
database.get_db().registrations.delete_one({"email": "old@b.co"})
database.get_db().tickets.delete_one({"email": "old@b.co"})
client.put("/api/admin/tickets/capacity", json={}, headers=CSRF)  # re-sync seat counters after the manual clean-up

check("delete news", client.delete(f"/api/admin/news/{post['id']}", headers=CSRF), 204)
check("delete news again", client.delete(f"/api/admin/news/{post['id']}", headers=CSRF), 404)
check("delete registration", client.delete(f"/api/admin/registrations/{regs[0]['id']}", headers=CSRF), 204)
check("deleted registration's ticket is gone", client.get(f"/api/tickets/{FORMULA_TICKET}"), 404)
check(
    "registrations are not editable",
    client.patch(f"/api/admin/registrations/{regs[1]['id']}", json={}, headers=CSRF),
    405,
)

check("logout", client.post("/api/admin/logout", headers=CSRF), 200)
check("session after logout", client.get("/api/admin/session", headers=CSRF), 401)

# ---------- brute force / spam limits ----------
for _ in range(settings.login_max_attempts):  # a successful login cleared earlier failures
    client.post("/api/admin/login", json={"password": "guess"}, headers=CSRF)
check("login locked after repeated failures", client.post("/api/admin/login", json={"password": "test-password-123"}, headers=CSRF), 429)

from app.routers.public import registration_limiter  # noqa: E402

registration_limiter.reset("testclient")
for i in range(registration_limiter.max_hits):
    client.post("/api/registrations", json={**reg(), "email": f"spam{i}@b.co"})
check("registration rate limit", client.post("/api/registrations", json={**reg(), "email": "spam-x@b.co"}), 429)

# ---------- capacity / sold out / gate stats ----------
from app.routers import admin as admin_routes, public as public_routes  # noqa: E402

public_routes.registration_limiter.reset("testclient")
admin_routes.failed_by_ip.reset("testclient")
admin_routes.failed_total.reset("all")
check("login again", client.post("/api/admin/login", json={"password": "test-password-123"}, headers=CSRF), 200)
db = database.get_db()
db.registrations.delete_many({})
db.tickets.delete_many({})
db.inventory.delete_many({})

avail = check("availability (unlimited)", client.get("/api/availability"), 200).json()
assert avail["sold_out"] is False and avail["roles"]["Attendee"]["remaining"] is None, avail
check("capacity bad role", client.put("/api/admin/tickets/capacity", json={"per_role": {"King": 3}}, headers=CSRF), 422)
check("capacity negative", client.put("/api/admin/tickets/capacity", json={"total": -1}, headers=CSRF), 422)
st = check(
    "set capacity",
    client.put("/api/admin/tickets/capacity", json={"total": 3, "per_role": {"Volunteer": 1}}, headers=CSRF),
    200,
).json()
assert st["capacity"] == 3 and st["sold"] == 0 and st["remaining"] == 3, st


def buy(email, role="Attendee"):
    return client.post("/api/registrations", json={**reg(), "email": email, "role": role})


def approve(code):
    return client.post(f"/api/admin/tickets/code/{code}/approve", headers=CSRF)


v1 = check("volunteer registers", buy("v1@b.co", "Volunteer"), 201).json()["ticket"]["code"]
v2 = check("2nd volunteer can still register (pending)", buy("v2@b.co", "Volunteer"), 201).json()["ticket"]["code"]
assert client.get("/api/availability").json()["roles"]["Volunteer"]["sold_out"] is False
check("approve volunteer 1/1", approve(v1), 200)
r = check("approve beyond pass capacity", approve(v2), 409)
assert "seats left" in r.json()["detail"], r.json()
check("new volunteer sign-ups stop when full", buy("v3@b.co", "Volunteer"), 409)
a = client.get("/api/availability").json()
assert a["roles"]["Volunteer"]["sold_out"] is True and a["roles"]["Attendee"]["remaining"] == 2, a
a1 = check("attendee registers", buy("a1@b.co"), 201).json()["ticket"]["code"]
check("dup email", buy("a1@b.co"), 409)
a3 = check("attendee registers (2)", buy("a2@b.co"), 201).json()["ticket"]["code"]
bulk = client.post("/api/admin/tickets/approve-many", json={"codes": [a1, a3]}, headers=CSRF).json()
assert len(bulk["approved"]) == 2, bulk
check("event sold out", buy("a3@b.co"), 409)
assert client.get("/api/availability").json()["sold_out"] is True
print("PASS  capacity is enforced at approval, per pass and in total")

check("cancel frees a seat", client.post(f"/api/admin/tickets/code/{a3}/status", json={"status": "revoked"}, headers=CSRF), 200)
assert client.get("/api/availability").json()["sold_out"] is False
a4 = check("register after seat freed", buy("a4@b.co"), 201).json()["ticket"]["code"]
check("approve into freed seat", approve(a4), 200)
check("restore blocked when full", client.post(f"/api/admin/tickets/code/{a3}/status", json={"status": "valid"}, headers=CSRF), 409)
regs_now = client.get("/api/admin/registrations", headers=CSRF).json()
a4r = next(x for x in regs_now if x["email"] == "a4@b.co")
check("delete frees a seat", client.delete(f"/api/admin/registrations/{a4r['id']}", headers=CSRF), 204)
check("restore after seat freed", client.post(f"/api/admin/tickets/code/{a3}/status", json={"status": "valid"}, headers=CSRF), 200)
v2r = next(x for x in regs_now if x["email"] == "v2@b.co")
check("deleting a pending registration", client.delete(f"/api/admin/registrations/{v2r['id']}", headers=CSRF), 204)
assert client.get("/api/admin/tickets/stats", headers=CSRF).json()["sold"] == 3  # pending held no seat
print("PASS  cancelled / deleted seats go back on sale; pending ones never held one")

client.post(f"/api/admin/tickets/code/{v1}/check-in", headers=CSRF)
client.post(f"/api/admin/tickets/code/{v1}/check-in", headers=CSRF)  # refused (already used)
client.get(f"/api/admin/tickets/code/{a3}", headers=CSRF)
stats = check("ticket stats", client.get("/api/admin/tickets/stats", headers=CSRF), 200).json()
assert stats["sold"] == 3 and stats["remaining"] == 0 and stats["sold_out"] is True, stats
assert stats["checked_in"] == 1 and stats["not_arrived"] == 2 and stats["refused_at_gate"] == 1, stats
assert stats["tickets_scanned"] == 2 and stats["scans_total"] == 3 and stats["attendance_rate"] == 33, stats
vol = next(x for x in stats["per_role"] if x["role"] == "Volunteer")
assert vol["capacity"] == 1 and vol["sold"] == 1 and vol["checked_in"] == 1 and vol["sold_out"] is True, vol
assert sum(h["count"] for h in stats["arrivals_by_hour"]) == 1
print("PASS  sales and gate stats add up")
check("stats need admin", TestClient(app).get("/api/admin/tickets/stats", headers=CSRF), 401)
check("remove limits", client.put("/api/admin/tickets/capacity", json={"total": None, "per_role": {}}, headers=CSRF), 200)
assert client.get("/api/availability").json()["sold_out"] is False

# ---------- registration links + payment proof ----------
public_routes.registration_limiter.reset("testclient")
db.registrations.delete_many({})
db.tickets.delete_many({})
db.payment_proofs.delete_many({})

check("links need admin", TestClient(app).get("/api/admin/links", headers=CSRF), 401)
check("link bad role", client.post("/api/admin/links", json={"name": "X", "roles": ["King"]}, headers=CSRF), 422)
lk = check(
    "generate link",
    client.post("/api/admin/links", json={"name": "GCU Lahore", "roles": ["Attendee"], "fee_amount": 2000,
                                          "payment_details": "Easypaisa 0345-1111111", "max_registrations": 2}, headers=CSRF),
    201,
).json()
assert len(lk["token"]) >= 12 and lk["used"] == 0 and lk["active"] is True, lk
pub = check("open link (public)", client.get(f"/api/links/{lk['token']}"), 200).json()
assert pub["open"] is True and pub["fee_amount"] == 2000 and pub["roles"] == ["Attendee"] and "token" not in pub, pub
check("unknown link", client.get("/api/links/" + "Q" * 12), 404)


def via(link, email, **over):
    return client.post("/api/registrations", json={**reg(), "link": link["token"], "role": "Attendee", "email": email, **over})


check("no link", client.post("/api/registrations", json={**reg(), "link": ""}), 422)
check("fake link", via({"token": "N" * 12}, "fake@b.co"), 403)
check("wrong pass for link", via(lk, "w@b.co", role="Volunteer"), 422)
check("missing payment proof", via(lk, "np@b.co", payment_proof=""), 422)
check("missing transaction ID", via(lk, "nr@b.co", payment_reference=""), 422)
check("bad payment method", via(lk, "nm@b.co", payment_method="Cash"), 422)
check("text file renamed as image", via(lk, "tx@b.co", payment_proof="data:image/png;base64,aGVsbG8gd29ybGQ="), 422)
check("svg not accepted", via(lk, "sv@b.co", payment_proof="data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="), 422)
print("PASS  payment proof + transaction ID are compulsory and checked")
g1 = check("register via link", via(lk, "g1@b.co", payment_reference="EP-77881"), 201).json()["ticket"]
check("reused transaction ID", via(lk, "g2@b.co", payment_reference="ep-77881"), 409)
check("register via link (2/2)", via(lk, "g2@b.co"), 201)
check("link full", via(lk, "g3@b.co"), 403)
assert client.get(f"/api/links/{lk['token']}").json()["reason"] == "This registration link is full."
print("PASS  link limits + duplicate transaction IDs enforced")

rows = check("list links", client.get("/api/admin/links", headers=CSRF), 200).json()
row = next(x for x in rows if x["id"] == lk["id"])
assert row["used"] == 2 and row["pending"] == 2 and row["approved"] == 0, row
regs_l = client.get("/api/admin/registrations", headers=CSRF).json()
r1 = next(x for x in regs_l if x["email"] == "g1@b.co")
assert r1["link_name"] == "GCU Lahore" and r1["payment_reference"] == "EP-77881" and r1["payment_amount"] == 2000 and r1["has_payment_proof"], r1
tk = next(t for t in client.get("/api/admin/tickets", headers=CSRF).json() if t["email"] == "g1@b.co")
assert tk["link_name"] == "GCU Lahore" and tk["payment_method"] == "JazzCash", tk
img = check("view payment proof", client.get(f"/api/admin/registrations/{r1['id']}/payment-proof", headers=CSRF), 200)
assert img.headers["content-type"] == "image/png" and img.content[:4] == b"\x89PNG" and img.headers["cache-control"] == "no-store"
check("proof needs admin", TestClient(app).get(f"/api/admin/registrations/{r1['id']}/payment-proof", headers=CSRF), 401)
check("proof bad id", client.get("/api/admin/registrations/../x/payment-proof", headers=CSRF), 404)
print("PASS  admin sees link + payment details and the screenshot")

check("close link", client.patch(f"/api/admin/links/{lk['id']}", json={"active": False}, headers=CSRF), 200)
assert client.get(f"/api/links/{lk['token']}").json()["open"] is False
check("delete used link refused", client.delete(f"/api/admin/links/{lk['id']}", headers=CSRF), 409)
spare = client.post("/api/admin/links", json={"name": "Spare"}, headers=CSRF).json()
check("delete unused link", client.delete(f"/api/admin/links/{spare['id']}", headers=CSRF), 204)
r2 = next(x for x in regs_l if x["email"] == "g2@b.co")
check("delete registration", client.delete(f"/api/admin/registrations/{r2['id']}", headers=CSRF), 204)
assert db.payment_proofs.count_documents({"registration_id": r2["id"]}) == 0
assert next(x for x in client.get("/api/admin/links", headers=CSRF).json() if x["id"] == lk["id"])["used"] == 1
print("PASS  deleting a registration erases its screenshot and frees its link slot")

# ---------- "check your status" on the registration page ----------
from app.routers.public import lookup_limiter  # noqa: E402

lookup_limiter.reset("testclient")
g1t = client.get(f"/api/tickets/{g1['code']}").json()
found = check("status lookup (email + txn)", client.post("/api/tickets/lookup", json={"email": " G1@B.co ", "payment_reference": "ep-77881"}), 200).json()
assert found["code"] == g1["code"] and found["status"] == g1t["status"] and "email" not in found, found
check("lookup wrong txn", client.post("/api/tickets/lookup", json={"email": "g1@b.co", "payment_reference": "EP-00000"}), 404)
check("lookup wrong email", client.post("/api/tickets/lookup", json={"email": "x@b.co", "payment_reference": "EP-77881"}), 404)
check("lookup injection", client.post("/api/tickets/lookup", json={"email": {"$ne": None}, "payment_reference": {"$ne": None}}), 422)
client.post(f"/api/admin/tickets/code/{g1['code']}/approve", headers=CSRF)
assert client.post("/api/tickets/lookup", json={"email": "g1@b.co", "payment_reference": "EP-77881"}).json()["status"] == "valid"
print("PASS  student sees Approved via email + transaction ID")
for _ in range(lookup_limiter.max_hits):
    client.post("/api/tickets/lookup", json={"email": "g1@b.co", "payment_reference": "EP-00000"})
check("lookup rate limited", client.post("/api/tickets/lookup", json={"email": "g1@b.co", "payment_reference": "EP-77881"}), 429)
bulk = check("bulk approve (no WhatsApp)", client.post("/api/admin/tickets/approve-many", json={"codes": [g1["code"]]}, headers=CSRF), 200).json()
assert set(bulk) == {"approved", "failed"}, bulk
check("WhatsApp endpoints removed", client.post(f"/api/admin/tickets/code/{g1['code']}/whatsapp", headers=CSRF), 404)

print("\nAll checks passed.")
