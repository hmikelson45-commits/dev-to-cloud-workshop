from datetime import datetime

from pydantic import BaseModel, Field


class NoteCreate(BaseModel):
    """Payload for creating a new note."""

    title: str = Field(..., min_length=1, max_length=200)
    content: str = ""
    tags: list[str] = Field(default_factory=list)
    category_id: str | None = None


class NoteUpdate(BaseModel):
    """Payload for updating an existing note."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    content: str | None = None
    tags: list[str] | None = None
    category_id: str | None = None


class NoteResponse(BaseModel):
    """Serialized note returned by the API."""

    id: str
    title: str
    content: str
    tags: list[str]
    category_id: str | None = None
    owner_id: str
    created_at: datetime
    updated_at: datetime
