"""Contribute: open, unassigned beginner-friendly issues, so people can find where to help.

Uses GitHub's issue search with an explicit, visible query: open issues with the
"good first issue" and/or "help wanted" label, no assignee, updated in the last
90 days, outside archived repositories. Public and CDN-cacheable.
"""

import re
from datetime import UTC, datetime, timedelta
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Query, Request, Response

from repofinder.core.config import get_settings
from repofinder.core.errors import InvalidRequestError
from repofinder.core.rate_limit import enforce_rate_limit
from repofinder.integrations.github_client import github_client

router = APIRouter(tags=["contribute"])
CACHE = "public, max-age=0, s-maxage=900, stale-while-revalidate=3600"

LABELS = {
    "good-first": '"good first issue"',
    "help-wanted": '"help wanted"',
    "any": '"good first issue","help wanted"',
}
FRESH_DAYS = 90
MAX_WORDS = 5
_LANGUAGE = re.compile(r"^[A-Za-z0-9+#. -]{1,40}$")
_REPO = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})/[A-Za-z0-9._-]{1,100}$")
_WORD = re.compile(r"[A-Za-z0-9][A-Za-z0-9+#.-]{0,39}")
_COLOR = re.compile(r"^[0-9a-fA-F]{6}$")
_MD_LINK = re.compile(r"(?<!!)\[([^\]]*)\]\([^)]*\)")
_MD_NOISE = re.compile(
    r"(```.*?```|<!--.*?-->|!\[[^\]]*\]\([^)]*\)|<[^>]+>|\[[ xX]\]|https?://\S+|[#>*_`~|-]{2,}|\s+)",
    re.S,
)


def issue_query(
    kind: str,
    language: str | None = None,
    keywords: str | None = None,
    repo: str | None = None,
    today: datetime | None = None,
) -> str:
    since = ((today or datetime.now(UTC)) - timedelta(days=FRESH_DAYS)).date().isoformat()
    parts = [
        "is:issue",
        "is:open",
        "no:assignee",
        "archived:false",
        f"label:{LABELS[kind]}",
        f"updated:>={since}",
    ]
    if repo:
        if not _REPO.match(repo):
            raise InvalidRequestError("Use the owner/name form for the repository.")
        parts.append(f"repo:{repo}")
    if language:
        if not _LANGUAGE.match(language):
            raise InvalidRequestError("That isn't a valid language name.")
        parts.append(f'language:"{language}"')
    if keywords:
        # Plain words only: anything else could change the meaning of the query.
        words = _WORD.findall(keywords)[:MAX_WORDS]
        parts.extend(words)
    return " ".join(parts)


def _excerpt(body: str | None, limit: int = 220) -> str | None:
    if not body:
        return None
    text = _MD_NOISE.sub(" ", _MD_LINK.sub(r"\1", body))
    text = re.sub(r"\s+", " ", text).strip(" -")
    if not text:
        return None
    return text if len(text) <= limit else text[: limit - 1].rsplit(" ", 1)[0] + "…"


def summarize_issue(item: dict[str, Any]) -> dict[str, Any]:
    repo = (item.get("repository_url") or "").removeprefix("https://api.github.com/repos/")
    user = item.get("user") or {}
    return {
        "id": item["id"],
        "number": item.get("number"),
        "title": item.get("title") or "(untitled)",
        "url": item.get("html_url"),
        "repository_full_name": repo,
        "labels": [
            {
                "name": lb.get("name", "")[:50],
                "color": lb["color"] if _COLOR.match(lb.get("color") or "") else None,
            }
            for lb in (item.get("labels") or [])[:6]
            if isinstance(lb, dict)
        ],
        "comments": int(item.get("comments") or 0),
        "created_at": item.get("created_at"),
        "updated_at": item.get("updated_at"),
        "author": user.get("login"),
        "author_avatar_url": user.get("avatar_url"),
        "excerpt": _excerpt(item.get("body")),
    }


@router.get("/contribute/issues")
async def contribute_issues(
    request: Request,
    response: Response,
    kind: Literal["good-first", "help-wanted", "any"] = "good-first",
    language: Annotated[str | None, Query(max_length=40)] = None,
    q: Annotated[str | None, Query(max_length=100)] = None,
    repo: Annotated[str | None, Query(max_length=140)] = None,
    sort: Literal["updated", "created", "comments"] = "updated",
    page: Annotated[int, Query(ge=1, le=10)] = 1,
    per_page: Annotated[int, Query(ge=5, le=50)] = 20,
):
    query = issue_query(kind, language or None, q or None, repo or None)
    await enforce_rate_limit(request, "search", get_settings().rate_limit_search_per_minute)
    async with github_client() as gh:
        data = (
            await gh.search_issues(
                query,
                sort=sort,
                order="asc" if sort == "comments" else "desc",
                per_page=per_page,
                page=page,
            )
        ).data
    total = int(data.get("total_count", 0))
    response.headers["Cache-Control"] = CACHE
    return {
        "items": [summarize_issue(i) for i in data.get("items", []) if "pull_request" not in i],
        "total_count": total,
        "page": page,
        "total_pages": max(1, min(10, -(-min(total, 1000) // per_page))) if total else 0,
        "query": query,
    }
