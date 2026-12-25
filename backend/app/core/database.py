import logging
import time
from typing import Optional

from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.database import Database

from .config import settings

log = logging.getLogger("uvicorn.error")
RETRY_SECONDS = 30

_client: Optional[MongoClient] = None
_ready = False          # indexes created = database reachable at least once
_last_attempt = 0.0
_last_error = ""


def connect(client: Optional[MongoClient] = None) -> Database:
    """Open the shared client and prepare indexes; pass a client to inject one (e.g. in tests).
    Raises if the database can't be reached."""
    global _client, _ready, _last_attempt, _last_error
    if client is not None or _client is None:
        _client = client or MongoClient(settings.mongodb_uri, tz_aware=True, serverSelectionTimeoutMS=8000)
    db = _client[settings.mongodb_db]
    _last_attempt = time.monotonic()
    try:
        ensure_indexes(db)
    except Exception as exc:
        _ready = False
        _last_error = type(exc).__name__
        raise
    _ready, _last_error = True, ""
    return db


def close() -> None:
    global _client, _ready
    if _client is not None:
        _client.close()
        _client = None
        _ready = False


def get_db() -> Database:
    """The database for a request. If startup couldn't reach MongoDB, try again (at most every 30 s)."""
    if _client is None or (not _ready and time.monotonic() - _last_attempt > RETRY_SECONDS):
        try:
            connect()
            log.info("Connected to MongoDB.")
        except Exception:  # noqa: BLE001 (the request itself will report the failure)
            pass
    return _client[settings.mongodb_db]


def status() -> str:
    """Last known state, for /api/health (no live call, so health checks stay instant)."""
    if _ready:
        return "connected"
    return f"unreachable ({_last_error})" if _last_error else "connecting"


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
