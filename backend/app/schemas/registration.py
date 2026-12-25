import base64
import binascii
import re
from typing import Literal, Optional, Tuple, get_args

from pydantic import BaseModel, Field, field_validator

from .common import StoredModel, strip_text

EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
PHONE_RE = re.compile(r"^[0-9+\-\s()]{7,20}$")

Role = Literal["Attendee", "Volunteer", "Performer / Talent", "Sponsor / Partner"]
ROLES = list(get_args(Role))

PaymentMethod = Literal["JazzCash", "Easypaisa", "Bank transfer", "Other"]
PAYMENT_METHODS = list(get_args(PaymentMethod))
REFERENCE_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9\-/ ]{3,39}$")
TOKEN_RE = re.compile(r"^[A-Za-z0-9_-]{8,40}$")
MAX_PROOF_BYTES = 2 * 1024 * 1024
DATA_URL_RE = re.compile(r"^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$")


def decode_proof(data_url: str) -> Tuple[str, bytes]:
    """Validate a payment screenshot sent as a data URL. Trusts the bytes, not the label."""
    m = DATA_URL_RE.match(data_url or "")
    if not m:
        raise ValueError("Upload a JPG, PNG or WebP screenshot of your payment.")
    try:
        raw = base64.b64decode(m.group(2), validate=True)
    except (binascii.Error, ValueError):
        raise ValueError("The payment screenshot could not be read. Please upload it again.")
    if len(raw) > MAX_PROOF_BYTES:
        raise ValueError("The payment screenshot is too large (max 2 MB).")
    if raw[:3] == b"\xff\xd8\xff":
        return "image/jpeg", raw
    if raw[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png", raw
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "image/webp", raw
    raise ValueError("The payment screenshot must be a real JPG, PNG or WebP image.")


class RegistrationIn(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(max_length=200)
    phone: str = Field(max_length=40)
    institution: str = Field(default="", max_length=160)
    role: Role
    message: str = Field(default="", max_length=1000)
    # Registration link the student came from (required: links are generated in the admin panel).
    link: str = Field(max_length=40)
    # Payment proof is compulsory: method + transaction ID + screenshot.
    payment_method: PaymentMethod
    payment_reference: str = Field(max_length=40)
    payment_proof: str = Field(max_length=3 * 1024 * 1024)
    # Honeypot: hidden from people, so only bots fill it.
    website: str = Field(default="", max_length=200)

    _strip = field_validator("full_name", "institution", "message", "phone", mode="before")(
        classmethod(lambda cls, v: strip_text(v))
    )

    @field_validator("email")
    @classmethod
    def valid_email(cls, v: str) -> str:
        v = v.strip().lower()
        if not EMAIL_RE.match(v):
            raise ValueError("Enter a valid email address.")
        return v

    @field_validator("phone")
    @classmethod
    def valid_phone(cls, v: str) -> str:
        if not PHONE_RE.match(v):
            raise ValueError("Enter a valid phone number.")
        return v

    @field_validator("link")
    @classmethod
    def valid_link(cls, v: str) -> str:
        if not TOKEN_RE.match(v or ""):
            raise ValueError("This registration link is not valid.")
        return v

    @field_validator("payment_reference", mode="before")
    @classmethod
    def valid_reference(cls, v):
        v = strip_text(v)
        if not isinstance(v, str) or not REFERENCE_RE.match(v):
            raise ValueError("Enter the transaction ID / reference number from your payment (4-40 letters or digits).")
        return v.upper()

    @field_validator("payment_proof")
    @classmethod
    def valid_proof(cls, v: str) -> str:
        decode_proof(v)
        return v


class RegistrationOut(StoredModel):
    full_name: str
    email: str
    phone: str
    institution: str
    role: str
    message: str
    link_id: str = ""
    link_name: str = ""
    payment_method: str = ""
    payment_reference: str = ""
    payment_amount: Optional[int] = None
    has_payment_proof: bool = False
