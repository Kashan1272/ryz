import re
import secrets
from typing import Any, Dict, Optional, Tuple

from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError

from .base import Document, MongoRepository, utcnow

# Ticket codes are 144-bit random tokens: impossible to guess, safe to put in a QR / URL.
CODE_RE = re.compile(r"^[A-Za-z0-9_-]{16,64}$")
HOLDER_FIELDS = (
    "full_name", "email", "phone", "institution", "role",
    "link_id", "link_name", "payment_method", "payment_reference", "payment_amount",
)
MAX_LOG = 50  # scan history kept per ticket

# pending  -> registered, waiting for an admin (no seat, QR not usable)
# declined -> admin said no (can still be approved later)
# valid    -> approved: QR admits once        checked_in -> used at the gate
# revoked  -> approved ticket cancelled by the team
PENDING, DECLINED = "pending", "declined"
VALID, CHECKED_IN, REVOKED = "valid", "checked_in", "revoked"
STATUSES = (PENDING, DECLINED, VALID, CHECKED_IN, REVOKED)
HOLDS_SEAT = (VALID, CHECKED_IN)
APPROVABLE = (PENDING, DECLINED)
GATE_ACTIONS = ("viewed", "checked_in", "rejected")


class TicketRepository(MongoRepository):
    collection_name = "tickets"

    @staticmethod
    def valid_code(code: str) -> bool:
        return bool(CODE_RE.match(code or ""))

    def by_code(self, code: str) -> Optional[Document]:
        if not self.valid_code(code):
            return None
        return self.serialize(self.collection.find_one({"code": code}))

    def for_registration(self, registration_id: str) -> Optional[Document]:
        return self.serialize(self.collection.find_one({"registration_id": registration_id}))

    def issue(self, registration: Document, status: str = PENDING) -> Document:
        """One ticket per registration; calling again returns the existing one.
        New tickets wait for admin approval before their QR admits anyone."""
        existing = self.for_registration(registration["id"])
        if existing:
            return existing
        data = {
            "code": secrets.token_urlsafe(18),
            "ref": f"RYZ27-{secrets.token_hex(3).upper()}",
            "registration_id": registration["id"],
            **{f: registration.get(f) if f == "payment_amount" else registration.get(f, "") for f in HOLDER_FIELDS},
            "status": status,
            "approved_at": None,
            "checked_in_at": None,
            "scan_count": 0,
            "last_scan_at": None,
            "scans": [],
        }
        try:
            return self.create(data)
        except DuplicateKeyError:
            return self.for_registration(registration["id"])

    def _log(self, query: Document, action: str, ip: str, changes: Optional[Dict[str, Any]] = None) -> Optional[Document]:
        """Apply `changes` and append to the history in one atomic update.
        Only gate scans count towards scan stats; admin actions (approve, cancel...) are just logged."""
        now = utcnow()
        update: Dict[str, Any] = {
            "$push": {"scans": {"$each": [{"at": now, "action": action, "ip": ip}], "$slice": -MAX_LOG}},
            "$set": {"updated_at": now, **(changes or {})},
        }
        if action in GATE_ACTIONS:
            update["$inc"] = {"scan_count": 1}
            update["$set"]["last_scan_at"] = now
        doc = self.collection.find_one_and_update(query, update, return_document=ReturnDocument.AFTER)
        return self.serialize(doc)

    def record_view(self, code: str, ip: str) -> Optional[Document]:
        return self._log({"code": code}, "viewed", ip) if self.valid_code(code) else None

    def check_in(self, code: str, ip: str) -> Tuple[Optional[Document], bool]:
        """Returns (ticket, admitted). Only the first check-in of a valid ticket succeeds,
        even if two gates scan the same QR at the same moment."""
        if not self.valid_code(code):
            return None, False
        doc = self._log({"code": code, "status": VALID}, "checked_in", ip, {"status": CHECKED_IN, "checked_in_at": utcnow()})
        if doc:
            return doc, True
        return self._log({"code": code}, "rejected", ip), False

    def approve(self, code: str, ip: str) -> Optional[Document]:
        """pending/declined -> valid. Returns None if it was already handled (e.g. by another admin)."""
        if not self.valid_code(code):
            return None
        return self._log(
            {"code": code, "status": {"$in": list(APPROVABLE)}}, "approved", ip, {"status": VALID, "approved_at": utcnow()}
        )

    def decline(self, code: str, ip: str) -> Optional[Document]:
        if not self.valid_code(code):
            return None
        return self._log({"code": code, "status": PENDING}, "declined", ip, {"status": DECLINED})

    def set_status(self, code: str, status: str, ip: str) -> Optional[Document]:
        """Admin corrections: undo a check-in (-> valid), revoke, or restore."""
        if status not in (VALID, REVOKED) or not self.valid_code(code):
            return None
        action = "revoked" if status == REVOKED else "reset"
        return self._log({"code": code}, action, ip, {"status": status, "checked_in_at": None})
