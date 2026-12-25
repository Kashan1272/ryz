from typing import Optional

from bson.binary import Binary
from pymongo.database import Database

from .base import Document, utcnow


class ProofRepository:
    """Payment screenshots, stored in MongoDB (Render's disk is wiped on every deploy)."""

    def __init__(self, db: Database):
        self.collection = db["payment_proofs"]

    def save(self, registration_id: str, content_type: str, data: bytes) -> None:
        self.collection.replace_one(
            {"registration_id": registration_id},
            {
                "registration_id": registration_id,
                "content_type": content_type,
                "size": len(data),
                "data": Binary(data),
                "created_at": utcnow(),
            },
            upsert=True,
        )

    def get(self, registration_id: str) -> Optional[Document]:
        return self.collection.find_one({"registration_id": registration_id})

    def delete(self, registration_id: str) -> None:
        self.collection.delete_many({"registration_id": registration_id})
