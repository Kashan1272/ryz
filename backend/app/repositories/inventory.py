from typing import Any, Dict, Iterable, Optional

from pymongo.database import Database
from pymongo.errors import DuplicateKeyError

EVENT_ID = "ryz27"
LOW_STOCK = 25  # the public site shows "Only N left" at or below this


class InventoryRepository:
    """Seat counter for the event: an optional total capacity plus an optional capacity per pass.

    Reserving is one conditional `$inc`, so the last seat can never be sold twice, even when
    two people press Register at the same moment. `None` capacity means unlimited.
    """

    def __init__(self, db: Database):
        self.collection = db["inventory"]

    def get(self) -> Dict[str, Any]:
        doc = self.collection.find_one({"_id": EVENT_ID})
        if doc:
            return doc
        # First use: start from the approved tickets that already exist (only those hold a seat).
        sold = {
            r["_id"]: r["n"]
            for r in self.collection.database["tickets"].aggregate(
                [{"$match": {"status": {"$in": ["valid", "checked_in"]}}}, {"$group": {"_id": "$role", "n": {"$sum": 1}}}]
            )
        }
        doc = {"_id": EVENT_ID, "total": None, "per_role": {}, "sold_total": sum(sold.values()), "sold": sold}
        try:
            self.collection.insert_one(doc)
        except DuplicateKeyError:
            doc = self.collection.find_one({"_id": EVENT_ID})
        return doc

    @staticmethod
    def _below(cap: Optional[int]) -> Dict[str, Any]:
        # `$not $gte` also matches a counter that doesn't exist yet (= 0 sold).
        return {"$not": {"$gte": cap}}

    def reserve(self, role: str) -> bool:
        doc = self.get()
        query: Dict[str, Any] = {"_id": EVENT_ID}
        if doc.get("total") is not None:
            query["sold_total"] = self._below(doc["total"])
        role_cap = (doc.get("per_role") or {}).get(role)
        if role_cap is not None:
            query[f"sold.{role}"] = self._below(role_cap)
        result = self.collection.update_one(query, {"$inc": {"sold_total": 1, f"sold.{role}": 1}})
        return result.modified_count == 1

    def release(self, role: str) -> None:
        self.collection.update_one(
            {"_id": EVENT_ID, "sold_total": {"$gt": 0}, f"sold.{role}": {"$gt": 0}},
            {"$inc": {"sold_total": -1, f"sold.{role}": -1}},
        )

    def configure(self, total: Optional[int], per_role: Dict[str, Optional[int]]) -> None:
        self.get()
        clean = {k: v for k, v in per_role.items() if v is not None}
        self.collection.update_one({"_id": EVENT_ID}, {"$set": {"total": total, "per_role": clean}})

    def recount(self, sold_by_role: Dict[str, int]) -> None:
        """Re-sync the counters from the tickets themselves (source of truth)."""
        self.get()
        self.collection.update_one(
            {"_id": EVENT_ID},
            {"$set": {"sold": dict(sold_by_role), "sold_total": sum(sold_by_role.values())}},
        )

    def availability(self, roles: Iterable[str]) -> Dict[str, Any]:
        doc = self.get()
        sold = doc.get("sold") or {}
        caps = doc.get("per_role") or {}
        total = doc.get("total")
        sold_total = doc.get("sold_total", 0)
        total_left = None if total is None else max(0, total - sold_total)

        per_role = {}
        for role in roles:
            cap = caps.get(role)
            n = sold.get(role, 0)
            left = None if cap is None else max(0, cap - n)
            # A pass is limited by its own cap and by the overall cap, whichever is tighter.
            limits = [v for v in (left, total_left) if v is not None]
            remaining = min(limits) if limits else None
            per_role[role] = {"capacity": cap, "sold": n, "remaining": remaining, "sold_out": remaining == 0}
        return {
            "capacity": total,
            "sold": sold_total,
            "remaining": total_left,
            "sold_out": total_left == 0,
            "per_role": per_role,
        }
