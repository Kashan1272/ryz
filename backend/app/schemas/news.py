from typing import Optional

from pydantic import BaseModel, Field, field_validator

from .common import StoredModel, strip_text


class NewsIn(BaseModel):
    title: str = Field(min_length=3, max_length=200)
    body: str = Field(min_length=3, max_length=10000)
    published: bool = True

    _strip = field_validator("title", "body", mode="before")(classmethod(lambda cls, v: strip_text(v)))


class NewsUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=200)
    body: Optional[str] = Field(default=None, min_length=3, max_length=10000)
    published: Optional[bool] = None

    _strip = field_validator("title", "body", mode="before")(classmethod(lambda cls, v: strip_text(v)))


class NewsOut(StoredModel):
    title: str
    body: str
    published: bool
