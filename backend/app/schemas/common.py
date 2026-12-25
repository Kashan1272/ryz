from datetime import datetime, timezone

from pydantic import BaseModel, field_validator


class StoredModel(BaseModel):
    """Base for documents read back from MongoDB."""

    id: str
    created_at: datetime
    updated_at: datetime

    @field_validator("created_at", "updated_at")
    @classmethod
    def as_utc(cls, v: datetime) -> datetime:
        return v.replace(tzinfo=timezone.utc) if v.tzinfo is None else v


def strip_text(v):
    return v.strip() if isinstance(v, str) else v
