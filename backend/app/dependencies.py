from fastapi import Depends
from pymongo.database import Database

from .core.database import get_db
from .repositories import (
    InventoryRepository,
    LinkRepository,
    NewsRepository,
    ProofRepository,
    RegistrationRepository,
    TicketRepository,
)


def registrations_repo(db: Database = Depends(get_db)) -> RegistrationRepository:
    return RegistrationRepository(db)


def news_repo(db: Database = Depends(get_db)) -> NewsRepository:
    return NewsRepository(db)


def tickets_repo(db: Database = Depends(get_db)) -> TicketRepository:
    return TicketRepository(db)


def inventory_repo(db: Database = Depends(get_db)) -> InventoryRepository:
    return InventoryRepository(db)


def links_repo(db: Database = Depends(get_db)) -> LinkRepository:
    return LinkRepository(db)


def proofs_repo(db: Database = Depends(get_db)) -> ProofRepository:
    return ProofRepository(db)
