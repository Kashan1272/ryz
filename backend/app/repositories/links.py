import secrets
from typing import Any, Dict, List, Optional

from pymongo import ReturnDocument

from .base import Document, MongoRepository, to_object_id


class LinkRepository(MongoRepository):
    """Registration links generated in the admin panel. Students can only register through one."""

    collection_name = "reg_links"

    def create(self, data: Document) -> Document:
        return super().create({**data, "token": secrets.token_urlsafe(9), "used": 0})

    def by_token(self, token: str) -> Optional[Document]:
        return self.serialize(self.collection.find_one({"token": token}))

    @staticmethod
    def closed_reason(link: Optional[Document]) -> str:
        if not link:
            return "This registration link is not valid."
        if not link.get("active"):
            return "This registration link has been closed by the RYZ team."
        cap = link.get("max_registrations")
        if cap is not None and link.get("used", 0) >= cap:
            return "This registration link is full."
        return ""

    def claim(self, link: Document) -> bool:
        """Count one registration against the link; fails atomically when it is full or closed."""
        query: Dict[str, Any] = {"_id": to_object_id(link["id"]), "active": True}
        cap = link.get("max_registrations")
        if cap is not None:
            query["used"] = {"$not": {"$gte": cap}}
        return self.collection.find_one_and_update(query, {"$inc": {"used": 1}}, return_document=ReturnDocument.AFTER) is not None

    def release(self, link_id: str) -> None:
        oid = to_object_id(link_id)
        if oid:
            self.collection.update_one({"_id": oid, "used": {"$gt": 0}}, {"$inc": {"used": -1}})

    def with_stats(self) -> List[Document]:
        """Links plus how their registrations are doing (from the tickets)."""
        links = self.find()
        stats: Dict[str, Dict[str, Any]] = {}
        for row in self.collection.database["tickets"].aggregate(
            [{"$group": {"_id": {"link": "$link_id", "status": "$status"}, "n": {"$sum": 1}, "last": {"$max": "$created_at"}}}]
        ):
            s = stats.setdefault(row["_id"].get("link") or "", {"last": None})
            s[row["_id"]["status"]] = row["n"]
            if row.get("last") and (s["last"] is None or row["last"] > s["last"]):
                s["last"] = row["last"]
        for link in links:
            s = stats.get(link["id"], {})
            link["pending"] = s.get("pending", 0)
            link["declined"] = s.get("declined", 0)
            link["checked_in"] = s.get("checked_in", 0)
            link["approved"] = s.get("valid", 0) + s.get("checked_in", 0)
            link["last_registration_at"] = s.get("last")
        return links
