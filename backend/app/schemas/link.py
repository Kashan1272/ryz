from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator

from .common import StoredModel, strip_text
from .registration import ROLES


def _roles(v: Optional[List[str]]) -> Optional[List[str]]:
    if v is None:
        return v
    v = list(dict.fromkeys(v))  # unique, keep order
    for role in v:
        if role not in ROLES:
            raise ValueError(f"Unknown pass type: {role}")
    if not v:
        raise ValueError("Choose at least one pass type.")
    return v


class LinkIn(BaseModel):
    """A registration link the team shares (e.g. one per university or batch)."""

    name: str = Field(min_length=2, max_length=80)
    roles: List[str] = Field(default_factory=lambda: list(ROLES))
    fee_amount: Optional[int] = Field(default=None, ge=0, le=1_000_000)
    payment_details: str = Field(default="", max_length=600)
    max_registrations: Optional[int] = Field(default=None, ge=1, le=100_000)
    active: bool = True

    _strip = field_validator("name", "payment_details", mode="before")(classmethod(lambda cls, v: strip_text(v)))
    _r = field_validator("roles")(classmethod(lambda cls, v: _roles(v)))


class LinkUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=80)
    roles: Optional[List[str]] = None
    fee_amount: Optional[int] = Field(default=None, ge=0, le=1_000_000)
    payment_details: Optional[str] = Field(default=None, max_length=600)
    max_registrations: Optional[int] = Field(default=None, ge=1, le=100_000)
    active: Optional[bool] = None

    _strip = field_validator("name", "payment_details", mode="before")(classmethod(lambda cls, v: strip_text(v)))
    _r = field_validator("roles")(classmethod(lambda cls, v: _roles(v)))


class LinkOut(StoredModel):
    token: str
    name: str
    roles: List[str]
    fee_amount: Optional[int] = None
    payment_details: str = ""
    max_registrations: Optional[int] = None
    active: bool
    used: int = 0
    # filled in by the list endpoint
    pending: int = 0
    approved: int = 0
    declined: int = 0
    checked_in: int = 0
    last_registration_at: Optional[datetime] = None


class LinkPublic(BaseModel):
    """What a student sees when opening the link."""

    name: str
    roles: List[str]
    fee_amount: Optional[int] = None
    payment_details: str = ""
    open: bool
    reason: str = ""
