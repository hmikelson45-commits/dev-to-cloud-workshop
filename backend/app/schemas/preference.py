from datetime import datetime
from typing import Literal

from pydantic import BaseModel

from app.schemas.task import TaskPriority

ThemeOption = Literal["light", "dark", "system"]


class PreferencesUpdate(BaseModel):
    """Payload for creating or updating workspace preferences."""

    theme: ThemeOption | None = None
    compact_mode: bool | None = None
    default_task_priority: TaskPriority | None = None
    daily_digest_enabled: bool | None = None


class PreferencesResponse(BaseModel):
    """Serialized workspace preferences returned by the API."""

    theme: ThemeOption = "light"
    compact_mode: bool = False
    default_task_priority: TaskPriority = "medium"
    daily_digest_enabled: bool = False
    owner_id: str = "default-user"
    updated_at: datetime | None = None
