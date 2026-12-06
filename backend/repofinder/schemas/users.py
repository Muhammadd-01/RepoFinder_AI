from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

Theme = Literal["dark", "light", "system"]
PreferredView = Literal["grid", "list"]
DefaultSort = Literal["best-match", "stars", "forks", "updated", "help-wanted-issues"]


class Profile(BaseModel):
    id: UUID
    username: str | None = None
    full_name: str | None = None
    avatar_url: str | None = None
    created_at: datetime
    updated_at: datetime


class UserSettings(BaseModel):
    theme: Theme
    preferred_view: PreferredView
    default_sort: DefaultSort
    updated_at: datetime


class Me(BaseModel):
    id: UUID
    email: str | None
    profile: Profile
    settings: UserSettings


class ProfileUpdate(BaseModel):
    """Only the fields present in the request are changed."""

    model_config = ConfigDict(extra="forbid")

    username: str | None = Field(default=None, pattern=r"^[A-Za-z0-9_-]{3,39}$")
    full_name: str | None = Field(default=None, max_length=100)
    avatar_url: str | None = Field(default=None, max_length=2048, pattern=r"^https://")

    @field_validator("full_name")
    @classmethod
    def _strip(cls, value: str | None) -> str | None:
        if value is None:
            return None
        value = value.strip()
        return value or None


class SettingsUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    theme: Theme | None = None
    preferred_view: PreferredView | None = None
    default_sort: DefaultSort | None = None
