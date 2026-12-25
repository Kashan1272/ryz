from .base import MongoRepository
from .inventory import InventoryRepository
from .links import LinkRepository
from .proofs import ProofRepository
from .tickets import HOLDS_SEAT, TicketRepository


class RegistrationRepository(MongoRepository):
    collection_name = "registrations"

    def email_taken(self, email: str) -> bool:
        return self.exists({"email": email})

    def reference_used(self, reference: str) -> bool:
        return self.exists({"payment_reference": reference})

    def delete(self, doc_id: str) -> bool:
        # A removed registration must not leave a ticket that still opens the gate; an approved
        # seat goes back on sale, its link slot is freed and the payment screenshot is erased.
        db = self.collection.database
        registration = self.get(doc_id)
        tickets = db[TicketRepository.collection_name]
        ticket = tickets.find_one({"registration_id": doc_id}, {"status": 1, "role": 1})
        deleted = super().delete(doc_id)
        if not deleted:
            return False
        if ticket:
            tickets.delete_many({"registration_id": doc_id})
            if ticket.get("status") in HOLDS_SEAT:
                InventoryRepository(db).release(ticket["role"])
        ProofRepository(db).delete(doc_id)
        if registration and registration.get("link_id"):
            LinkRepository(db).release(registration["link_id"])
        return True
