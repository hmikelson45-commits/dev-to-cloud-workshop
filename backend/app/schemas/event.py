from datetime import datetime

from pydantic import BaseModel, Field


class EventCreate(BaseModel):
    """Payload for creating a calendar event."""

    title: str = Field(..., min_length=1, max_length=200)
    description: str | None = None
    starts_at: datetime
    ends_at: datetime | None = None
    location: str | None = None


class EventUpdate(BaseModel):
    """Payload for updating an existing calendar event."""

    title: str | None = Field(default=None, min_length=1, max_length=200)
    description: str | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    location: str | None = None


class EventResponse(BaseModel):
    """Serialized calendar event returned by the API."""

    id: str
    title: str
    description: str | None = None
    starts_at: datetime
    ends_at: datetime | None = None
    location: str | None = None
    owner_id: str
    created_at: datetime
    updated_at: datetime
