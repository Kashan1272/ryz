from datetime import datetime, timezone
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field, field_validator

from .common import StoredModel


def _utc(v: Optional[datetime]) -> Optional[datetime]:
    return v.replace(tzinfo=timezone.utc) if isinstance(v, datetime) and v.tzinfo is None else v


class TicketScan(BaseModel):
    at: datetime
    action: str
    ip: str = ""

    _at = field_validator("at")(classmethod(lambda cls, v: _utc(v)))


class TicketSummary(StoredModel):
    """Row in the admin tickets list (no scan history)."""

    code: str
    ref: str
    registration_id: str
    full_name: str
    email: str
    phone: str
    institution: str = ""
    role: str
    status: str
    link_id: str = ""
    link_name: str = ""
    payment_method: str = ""
    payment_reference: str = ""
    payment_amount: Optional[int] = None
    approved_at: Optional[datetime] = None
    checked_in_at: Optional[datetime] = None
    scan_count: int = 0
    last_scan_at: Optional[datetime] = None

    _times = field_validator("approved_at", "checked_in_at", "last_scan_at")(classmethod(lambda cls, v: _utc(v)))


class TicketOut(TicketSummary):
    """Full ticket, shown to staff after a scan."""

    scans: List[TicketScan] = Field(default_factory=list)


class TicketPublic(BaseModel):
    """What the ticket holder sees on their own ticket page: nothing sensitive."""

    code: str
    ref: str
    full_name: str
    role: str
    status: str


class CheckInOut(BaseModel):
    admitted: bool
    ticket: TicketOut


class TicketStatusIn(BaseModel):
    status: Literal["valid", "revoked"]


class CapacityIn(BaseModel):
    """Seats on sale. Leave a value empty (null) for no limit."""

    total: Optional[int] = Field(default=None, ge=0, le=100000)
    per_role: Dict[str, Optional[int]] = Field(default_factory=dict)

    @field_validator("per_role")
    @classmethod
    def known_roles(cls, v: Dict[str, Optional[int]]) -> Dict[str, Optional[int]]:
        from .registration import ROLES

        for role, cap in v.items():
            if role not in ROLES:
                raise ValueError(f"Unknown pass type: {role}")
            if cap is not None and not 0 <= cap <= 100000:
                raise ValueError("Capacity must be between 0 and 100000.")
        return v


class CodesIn(BaseModel):
    codes: List[str] = Field(min_length=1, max_length=500)


class TicketLookupIn(BaseModel):
    """Find your own ticket from any device: both must match the registration."""

    email: str = Field(min_length=3, max_length=200)
    payment_reference: str = Field(min_length=4, max_length=40)
