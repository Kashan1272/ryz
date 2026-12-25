from typing import Optional

from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.database import Database

from .config import settings

_client: Optional[MongoClient] = None


def connect(client: Optional[MongoClient] = None) -> Database:
    """Open the shared client once; pass a client to inject one (e.g. in tests)."""
    global _client
    _client = client or MongoClient(settings.mongodb_uri, tz_aware=True, serverSelectionTimeoutMS=8000)
    db = _client[settings.mongodb_db]
    ensure_indexes(db)
    return db


def close() -> None:
    global _client
    if _client is not None:
        _client.close()
        _client = None


def get_db() -> Database:
    if _client is None:
        connect()
    return _client[settings.mongodb_db]


def ensure_indexes(db: Database) -> None:
    db.registrations.create_index([("email", ASCENDING)], unique=True)
    db.registrations.create_index([("created_at", DESCENDING)])
    db.news.create_index([("published", ASCENDING), ("created_at", DESCENDING)])
    db.registrations.create_index([("payment_reference", ASCENDING)])
    db.registrations.create_index([("link_id", ASCENDING)])
    db.reg_links.create_index([("token", ASCENDING)], unique=True)
    db.payment_proofs.create_index([("registration_id", ASCENDING)], unique=True)
    db.tickets.create_index([("link_id", ASCENDING)])
    db.tickets.create_index([("code", ASCENDING)], unique=True)
    db.tickets.create_index([("registration_id", ASCENDING)], unique=True)
    db.tickets.create_index([("status", ASCENDING)])
    db.tickets.create_index([("created_at", DESCENDING)])
