from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

SortOption = Literal["best-match", "stars", "forks", "updated", "help-wanted-issues"]


class SearchFilters(BaseModel):
    """Optional refinements. None of these is ever required or added automatically."""

    model_config = ConfigDict(extra="forbid")

    language: str | None = Field(default=None, max_length=50, pattern=r"^[A-Za-z0-9+#.\- ]+$")
    min_stars: int | None = Field(default=None, ge=0, le=10_000_000)
    min_forks: int | None = Field(default=None, ge=0, le=10_000_000)
    license: str | None = Field(default=None, max_length=50, pattern=r"^[A-Za-z0-9.\-]+$")
    created_after: date | None = None
    pushed_after: date | None = None
    include_forks: bool = False
    archived: Literal["any", "exclude", "only"] = "any"
    topic: str | None = Field(default=None, max_length=50, pattern=r"^[a-z0-9][a-z0-9\-]*$")
    owner: str | None = Field(
        default=None, max_length=39, pattern=r"^[A-Za-z0-9](?:[A-Za-z0-9-]*)$"
    )

    @field_validator("language", "license", "topic", "owner")
    @classmethod
    def _blank_to_none(cls, value: str | None) -> str | None:
        return value.strip() or None if value else None

    def to_qualifiers(self) -> list[str]:
        q: list[str] = []
        if self.language:
            lang = self.language.strip()
            q.append(f'language:"{lang}"' if " " in lang else f"language:{lang}")
        if self.min_stars is not None:
            q.append(f"stars:>={self.min_stars}")
        if self.min_forks is not None:
            q.append(f"forks:>={self.min_forks}")
        if self.license:
            q.append(f"license:{self.license.lower()}")
        if self.created_after:
            q.append(f"created:>={self.created_after.isoformat()}")
        if self.pushed_after:
            q.append(f"pushed:>={self.pushed_after.isoformat()}")
        if self.include_forks:
            q.append("fork:true")
        if self.archived == "exclude":
            q.append("archived:false")
        elif self.archived == "only":
            q.append("archived:true")
        if self.topic:
            q.append(f"topic:{self.topic}")
        if self.owner:
            q.append(f"user:{self.owner}")
        return q

    def is_empty(self) -> bool:
        return not self.to_qualifiers()


class Owner(BaseModel):
    login: str
    avatar_url: str | None
    html_url: str
    type: str | None


class License(BaseModel):
    spdx_id: str | None
    name: str | None


class RepoSummary(BaseModel):
    id: int
    full_name: str
    name: str
    owner: Owner
    description: str | None
    html_url: str
    homepage: str | None
    language: str | None
    stars: int
    forks: int
    open_issues: int
    created_at: datetime | None
    updated_at: datetime | None
    pushed_at: datetime | None
    license: License | None
    topics: list[str]
    archived: bool
    fork: bool
    default_branch: str | None

    @classmethod
    def from_github(cls, item: dict) -> "RepoSummary":
        owner = item.get("owner") or {}
        lic = item.get("license")
        return cls(
            id=item["id"],
            full_name=item["full_name"],
            name=item["name"],
            owner=Owner(
                login=owner.get("login", ""),
                avatar_url=owner.get("avatar_url"),
                html_url=owner.get("html_url") or f"https://github.com/{owner.get('login', '')}",
                type=owner.get("type"),
            ),
            description=item.get("description"),
            html_url=item["html_url"],
            homepage=item.get("homepage") or None,
            language=item.get("language"),
            stars=item.get("stargazers_count", 0),
            forks=item.get("forks_count", 0),
            open_issues=item.get("open_issues_count", 0),
            created_at=item.get("created_at"),
            updated_at=item.get("updated_at"),
            pushed_at=item.get("pushed_at"),
            license=License(spdx_id=lic.get("spdx_id"), name=lic.get("name")) if lic else None,
            topics=item.get("topics") or [],
            archived=bool(item.get("archived")),
            fork=bool(item.get("fork")),
            default_branch=item.get("default_branch"),
        )


class MatchInfo(BaseModel):
    matched: list[str]
    terms: int
    coverage: float
    exact: bool
    score: float


class RankedRepo(RepoSummary):
    category: str = "Other"
    match: MatchInfo | None = None


class CategoryCount(BaseModel):
    name: str
    count: int


class SearchMeta(BaseModel):
    query: str
    effective_query: str
    stage: int
    stage_description: str
    relaxed: bool
    keywords: list[str]
    ignored_words: list[str]
    truncated: bool
    filters_applied: list[str]
    sort: SortOption
    order: Literal["asc", "desc"]
    match_mode: Literal["best", "all"] = "all"
    hidden_count: int = 0
    partial_fallback: bool = False


class SearchResponse(BaseModel):
    items: list[RankedRepo]
    categories: list[CategoryCount] = []
    total_count: int
    accessible_count: int
    page: int
    per_page: int
    total_pages: int
    incomplete_results: bool
    related_topics: list[str]
    notices: list[str]
    meta: SearchMeta
