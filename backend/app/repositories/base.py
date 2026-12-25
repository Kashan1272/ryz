from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Sequence, Tuple

from bson import ObjectId
from bson.errors import InvalidId
from pymongo import DESCENDING, ReturnDocument
from pymongo.database import Database

Document = Dict[str, Any]
Sort = Sequence[Tuple[str, int]]


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def to_object_id(value: str) -> Optional[ObjectId]:
    try:
        return ObjectId(value)
    except (InvalidId, TypeError):
        return None


class MongoRepository:
    """Generic CRUD over one collection. Subclass and set `collection_name`."""

    collection_name: str = ""
    default_sort: Sort = (("created_at", DESCENDING),)

    def __init__(self, db: Database):
        if not self.collection_name:
            raise ValueError(f"{type(self).__name__} must set collection_name")
        self.collection = db[self.collection_name]

    @staticmethod
    def serialize(doc: Optional[Document]) -> Optional[Document]:
        if doc is None:
            return None
        doc = dict(doc)
        doc["id"] = str(doc.pop("_id"))
        return doc

    def create(self, data: Document) -> Document:
        now = utcnow()
        doc = {**data, "created_at": now, "updated_at": now}
        result = self.collection.insert_one(doc)
        doc["_id"] = result.inserted_id
        return self.serialize(doc)

    def get(self, doc_id: str) -> Optional[Document]:
        oid = to_object_id(doc_id)
        return self.serialize(self.collection.find_one({"_id": oid})) if oid else None

    def find(self, query: Optional[Document] = None, sort: Optional[Sort] = None, limit: int = 0) -> List[Document]:
        cursor = self.collection.find(query or {}).sort(list(sort or self.default_sort))
        if limit:
            cursor = cursor.limit(limit)
        return [self.serialize(d) for d in cursor]

    def exists(self, query: Document) -> bool:
        return self.collection.count_documents(query, limit=1) > 0

    def count(self, query: Optional[Document] = None) -> int:
        return self.collection.count_documents(query or {})

    def update(self, doc_id: str, changes: Document) -> Optional[Document]:
        oid = to_object_id(doc_id)
        if not oid:
            return None
        doc = self.collection.find_one_and_update(
            {"_id": oid},
            {"$set": {**changes, "updated_at": utcnow()}},
            return_document=ReturnDocument.AFTER,
        )
        return self.serialize(doc)

    def delete(self, doc_id: str) -> bool:
        oid = to_object_id(doc_id)
        return bool(oid) and self.collection.delete_one({"_id": oid}).deleted_count == 1

    def count_by(self, field_name: str) -> Dict[str, int]:
        pipeline = [{"$group": {"_id": f"${field_name}", "count": {"$sum": 1}}}]
        return {row["_id"]: row["count"] for row in self.collection.aggregate(pipeline)}
