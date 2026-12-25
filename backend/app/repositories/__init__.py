from .base import MongoRepository
from .inventory import InventoryRepository
from .links import LinkRepository
from .proofs import ProofRepository
from .news import NewsRepository
from .registrations import RegistrationRepository
from .tickets import TicketRepository

__all__ = ["InventoryRepository", "LinkRepository", "MongoRepository", "ProofRepository", "NewsRepository", "RegistrationRepository", "TicketRepository"]
