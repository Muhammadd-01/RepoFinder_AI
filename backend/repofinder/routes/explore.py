"""Discovery endpoints: rising repositories and owner profiles. Public, CDN-cacheable.

GitHub has no public "trending" API, so "rising" is defined openly as the
most-starred repositories *created* in the chosen period, and "active" as popular
repositories with a recent push. The exact GitHub query is returned with the data.
"""

import asyncio
import re
from collections import Counter
from datetime import UTC, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Query, Request, Response

from repofinder.core.config import get_settings
from repofinder.core.errors import InvalidRequestError
from repofinder.core.rate_limit import enforce_rate_limit
from repofinder.integrations.github_client import github_client
from repofinder.schemas.search import RepoSummary

router = APIRouter(tags=["explore"])
CACHE = "public, max-age=0, s-maxage=1800, stale-while-revalidate=86400"

PERIODS = {"day": 1, "week": 7, "month": 30, "year": 365}
# Minimum stars so each period's list isn't dominated by empty repositories.
MIN_STARS = {"new": {"day": 5, "week": 20, "month": 50, "year": 200}, "active": 1000}
_LANGUAGE = re.compile(r"^[A-Za-z0-9+#. -]{1,40}$")
_LOGIN = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$")


def rising_query(
    kind: str, period: str, language: str | None, today: datetime | None = None
) -> str:
    since = ((today or datetime.now(UTC)) - timedelta(days=PERIODS[period])).date().isoformat()
    if kind == "new":
        parts = [f"created:>={since}", f"stars:>={MIN_STARS['new'][period]}"]
    else:
        parts = [f"pushed:>={since}", f"stars:>={MIN_STARS['active']}"]
    if language:
        if not _LANGUAGE.match(language):
            raise InvalidRequestError("That isn't a valid language name.")
        parts.append(f'language:"{language}"')
    return " ".join(parts)


@router.get("/explore/rising")
async def rising(
    request: Request,
    response: Response,
    kind: Literal["new", "active"] = "new",
    period: Literal["day", "week", "month", "year"] = "week",
    language: Annotated[str | None, Query(max_length=40)] = None,
    page: Annotated[int, Query(ge=1, le=10)] = 1,
    per_page: Annotated[int, Query(ge=5, le=50)] = 20,
):
    query = rising_query(kind, period, language or None)
    await enforce_rate_limit(request, "search", get_settings().rate_limit_search_per_minute)
    async with github_client() as gh:
        data = (
            await gh.search_repositories(
                query, sort="stars", order="desc", per_page=per_page, page=page
            )
        ).data
    items = [RepoSummary.from_github(i).model_dump(mode="json") for i in data.get("items", [])]
    total = int(data.get("total_count", 0))
    response.headers["Cache-Control"] = CACHE
    return {
        "items": items,
        "total_count": total,
        "page": page,
        "total_pages": max(1, min(10, -(-min(total, 1000) // per_page))) if total else 0,
        "kind": kind,
        "period": period,
        "query": query,
    }


@router.get("/owners/{login}")
async def owner(login: str, request: Request, response: Response):
    if not _LOGIN.match(login):
        raise InvalidRequestError("That isn't a valid GitHub username.")
    await enforce_rate_limit(request, "repo", get_settings().rate_limit_default_per_minute)
    async with github_client() as gh:
        # Both calls only need the login, so run them together.
        user_resp, repos_resp = await asyncio.gather(
            gh.get_user(login),
            gh.search_repositories(
                f"user:{login}", sort="stars", order="desc", per_page=30, page=1
            ),
        )
    profile, repos = user_resp.data or {}, repos_resp.data
    items = [RepoSummary.from_github(i) for i in repos.get("items", [])]
    languages = Counter(r.language for r in items if r.language)
    response.headers["Cache-Control"] = CACHE
    return {
        "profile": {
            k: profile.get(k)
            for k in (
                "login",
                "name",
                "avatar_url",
                "html_url",
                "bio",
                "company",
                "blog",
                "location",
                "twitter_username",
                "public_repos",
                "followers",
                "following",
                "type",
                "created_at",
            )
        },
        "repositories": [r.model_dump(mode="json") for r in items],
        "repository_count": int(repos.get("total_count", 0)),
        "top_stars": sum(r.stars for r in items),
        "languages": [{"name": n, "repos": c} for n, c in languages.most_common(8)],
    }
