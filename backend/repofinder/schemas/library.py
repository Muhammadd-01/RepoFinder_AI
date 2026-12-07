"""Request bodies for user data. The owner is always the verified user; bodies never carry user_id."""

from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

# The last part needs a character other than a dot, so "owner/.." can never reach a GitHub URL.
FULL_NAME = r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})/\.*[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}$"
GITHUB_URL = r"^https://github\.com/"


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class BookmarkCreate(_Strict):
    repository_id: int = Field(gt=0)
    repository_full_name: str = Field(pattern=FULL_NAME)
    repository_url: str = Field(pattern=GITHUB_URL, max_length=300)
    repository_name: str = Field(min_length=1, max_length=100)
    owner_login: str = Field(min_length=1, max_length=39)
    description: str | None = Field(default=None, max_length=2000)
    primary_language: str | None = Field(default=None, max_length=100)
    stars: int = Field(default=0, ge=0)
    personal_note: str | None = Field(default=None, max_length=5000)


class BookmarkUpdate(_Strict):
    personal_note: str | None = Field(default=None, max_length=5000)


class CollectionCreate(_Strict):
    name: str = Field(min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=1000)

    @field_validator("name")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name can't be blank")
        return v


class CollectionUpdate(_Strict):
    name: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=1000)


class CollectionItemCreate(_Strict):
    repository_full_name: str = Field(pattern=FULL_NAME)
    repository_url: str = Field(pattern=GITHUB_URL, max_length=300)
    repository_id: int | None = Field(default=None, gt=0)
    description: str | None = Field(default=None, max_length=2000)
    primary_language: str | None = Field(default=None, max_length=100)
    stars: int | None = Field(default=None, ge=0)


class SearchHistoryCreate(_Strict):
    query: str = Field(min_length=1, max_length=512)
    filters: dict[str, Any] = Field(default_factory=dict)
    result_count: int | None = Field(default=None, ge=0)

    @field_validator("filters")
    @classmethod
    def _small(cls, v: dict) -> dict:
        if len(v) > 20 or len(str(v)) > 2000:
            raise ValueError("Too many filters")
        return v


class ViewCreate(_Strict):
    repository_full_name: str = Field(pattern=FULL_NAME)
    repository_url: str = Field(pattern=GITHUB_URL, max_length=300)
    repository_id: int | None = Field(default=None, gt=0)
    primary_language: str | None = Field(default=None, max_length=100)
    stars: int | None = Field(default=None, ge=0)


class SavedSearchCreate(_Strict):
    name: str = Field(min_length=1, max_length=100)
    query: str = Field(min_length=1, max_length=256)
    filters: dict[str, Any] = Field(default_factory=dict)

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name can't be blank")
        return v


class FollowCreate(_Strict):
    repository_full_name: str = Field(pattern=FULL_NAME)
    repository_id: int | None = Field(default=None, gt=0)


class FollowSeen(_Strict):
    release: str | None = Field(default=None, max_length=200)


class ShareUpdate(_Strict):
    public: bool
