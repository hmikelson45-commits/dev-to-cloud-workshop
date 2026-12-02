from datetime import datetime

from pydantic import BaseModel, Field


class CategoryCreate(BaseModel):
    """Payload for creating a category."""

    name: str = Field(..., min_length=1, max_length=80)
    color: str = Field(default="#3b82f6", max_length=32)
    description: str | None = None


class CategoryUpdate(BaseModel):
    """Payload for updating an existing category."""

    name: str | None = Field(default=None, min_length=1, max_length=80)
    color: str | None = Field(default=None, max_length=32)
    description: str | None = None


class CategoryResponse(BaseModel):
    """Serialized category returned by the API."""

    id: str
    name: str
    color: str
    description: str | None = None
    owner_id: str
    created_at: datetime
    updated_at: datetime
