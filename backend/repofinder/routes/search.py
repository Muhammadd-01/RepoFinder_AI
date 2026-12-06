"""GET /api/search: public, cacheable by the CDN, no account needed."""

from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Request, Response
from pydantic import ValidationError

from repofinder.core.config import get_settings
from repofinder.core.errors import InvalidRequestError
from repofinder.core.rate_limit import enforce_rate_limit
from repofinder.integrations.github_client import github_client
from repofinder.schemas.search import SearchFilters, SearchResponse, SortOption
from repofinder.services.search_service import search_repositories

router = APIRouter(tags=["search"])

# Identical searches from anyone are served from Vercel's CDN for 10 minutes,
# and stale copies for up to an hour while a fresh one is fetched.
PUBLIC_CACHE = "public, max-age=0, s-maxage=600, stale-while-revalidate=3600"


@router.get("/search", response_model=SearchResponse)
async def search(
    request: Request,
    response: Response,
    q: Annotated[str, Query(min_length=1, max_length=256)],
    page: Annotated[int, Query(ge=1, le=100)] = 1,
    per_page: Annotated[int, Query(ge=5, le=50)] = 20,
    sort: SortOption = "best-match",
    order: Literal["asc", "desc"] = "desc",
    stage: Annotated[int | None, Query(ge=0, le=3)] = None,
    language: str | None = None,
    min_stars: Annotated[int | None, Query(ge=0)] = None,
    min_forks: Annotated[int | None, Query(ge=0)] = None,
    license: str | None = None,
    created_after: date | None = None,
    pushed_after: date | None = None,
    include_forks: bool = False,
    archived: Literal["any", "exclude", "only"] = "any",
    topic: str | None = None,
    owner: str | None = None,
    match: Literal["best", "all"] = "best",
) -> SearchResponse:
    try:
        filters = SearchFilters(
            language=language,
            min_stars=min_stars,
            min_forks=min_forks,
            license=license,
            created_after=created_after,
            pushed_after=pushed_after,
            include_forks=include_forks,
            archived=archived,
            topic=topic,
            owner=owner,
        )
    except ValidationError as exc:
        fields = sorted({str(e["loc"][0]) for e in exc.errors() if e.get("loc")})
        raise InvalidRequestError(
            "Some filters are not valid.", details={"fields": fields}
        ) from exc

    await enforce_rate_limit(request, "search", get_settings().rate_limit_search_per_minute)

    async with github_client() as github:
        result = await search_repositories(
            github,
            query=q,
            filters=filters,
            sort=sort,
            order=order,
            page=page,
            per_page=per_page,
            stage=stage,
            match=match,
        )
    response.headers["Cache-Control"] = PUBLIC_CACHE
    return result
