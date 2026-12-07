"""Saved searches, followed repositories and shareable collections.

User data goes through the user's own token (RLS). The only service-role read is
the public collection page, which is filtered on is_public = true.
"""

import asyncio
import secrets
from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response
from pydantic import ValidationError

from repofinder.core.config import get_settings
from repofinder.core.errors import ConflictError, InvalidRequestError, NotFoundError
from repofinder.core.rate_limit import enforce_rate_limit, limit_writes
from repofinder.core.security import AuthUser, get_current_user
from repofinder.integrations.github_client import github_client
from repofinder.integrations.supabase_client import service_db
from repofinder.routes.library import _run
from repofinder.schemas.library import FollowCreate, FollowSeen, SavedSearchCreate, ShareUpdate
from repofinder.schemas.search import SearchFilters
from repofinder.services.search_service import search_repositories

router = APIRouter(tags=["library"], dependencies=[Depends(limit_writes)])
User = Annotated[AuthUser, Depends(get_current_user)]
MAX_SAVED = 50
MAX_FOLLOWS = 100


def _filters(raw: dict) -> SearchFilters:
    try:
        return SearchFilters(**raw)
    except (ValidationError, TypeError) as exc:
        raise InvalidRequestError("Those filters are not valid.") from exc


# ---- Saved searches -------------------------------------------------------


@router.get("/saved-searches")
async def list_saved(user: User):
    rows = await _run(
        user, lambda db: db.table("saved_searches").select("*").order("created_at", desc=True)
    )
    return {"items": rows}


@router.post("/saved-searches", status_code=201)
async def create_saved(body: SavedSearchCreate, user: User):
    _filters(body.filters)
    existing = await _run(user, lambda db: db.table("saved_searches").select("id"))
    if len(existing) >= MAX_SAVED:
        raise InvalidRequestError(f"You can save up to {MAX_SAVED} searches. Delete one first.")
    row = {**body.model_dump(), "user_id": str(user.id)}
    try:
        data = await _run(user, lambda db: db.table("saved_searches").insert(row))
    except ConflictError as exc:
        raise ConflictError("You already have a saved search with that name.") from exc
    return data[0]


@router.delete("/saved-searches/{saved_id}", status_code=204)
async def delete_saved(saved_id: UUID, user: User):
    data = await _run(user, lambda db: db.table("saved_searches").delete().eq("id", str(saved_id)))
    if not data:
        raise NotFoundError("Saved search not found.")
    return Response(status_code=204)


async def _get_saved(user: AuthUser, saved_id: UUID) -> dict:
    rows = await _run(
        user, lambda db: db.table("saved_searches").select("*").eq("id", str(saved_id)).limit(1)
    )
    if not rows:
        raise NotFoundError("Saved search not found.")
    return rows[0]


@router.get("/saved-searches/{saved_id}/new")
async def saved_new(saved_id: UUID, user: User, request: Request):
    """Repositories matching the saved search that were created since it was last checked."""
    saved = await _get_saved(user, saved_id)
    since = datetime.fromisoformat(saved["last_checked_at"]).date()
    base = _filters(saved["filters"]).model_dump()
    if not base.get("created_after") or base["created_after"] < since:
        base["created_after"] = since
    await enforce_rate_limit(request, "search", get_settings().rate_limit_search_per_minute)
    async with github_client() as gh:
        result = await search_repositories(
            gh, query=saved["query"], filters=SearchFilters(**base), per_page=10, match="all"
        )
    return {
        "since": since.isoformat(),
        "count": result.total_count,
        "items": [i.model_dump(mode="json") for i in result.items],
    }


@router.post("/saved-searches/{saved_id}/seen")
async def saved_seen(saved_id: UUID, user: User):
    data = await _run(
        user,
        lambda db: (
            db.table("saved_searches")
            .update({"last_checked_at": datetime.now(UTC).isoformat()})
            .eq("id", str(saved_id))
        ),
    )
    if not data:
        raise NotFoundError("Saved search not found.")
    return data[0]


# ---- Followed repositories ------------------------------------------------


async def _latest_releases(names: list[str]) -> dict[str, dict | None]:
    async with github_client() as gh:

        async def one(name):
            resp = await gh.request(f"/repos/{name}/releases/latest", allow_statuses=(404,))
            r = resp.data if resp.status == 200 and isinstance(resp.data, dict) else None
            return name, (
                {
                    "tag": r.get("tag_name"),
                    "name": r.get("name") or r.get("tag_name"),
                    "published_at": r.get("published_at"),
                    "url": r.get("html_url"),
                }
                if r
                else None
            )

        pairs = await asyncio.gather(*(one(n) for n in names), return_exceptions=True)
    return {p[0]: p[1] for p in pairs if isinstance(p, tuple)}


@router.get("/follows")
async def list_follows(user: User, request: Request, check: bool = True):
    rows = await _run(
        user,
        lambda db: db.table("followed_repositories").select("*").order("followed_at", desc=True),
    )
    if check and rows:
        await enforce_rate_limit(request, "repo", get_settings().rate_limit_default_per_minute)
        latest = await _latest_releases([r["repository_full_name"] for r in rows[:30]])
        for r in rows:
            rel = latest.get(r["repository_full_name"])
            r["latest_release"] = rel
            r["has_new_release"] = bool(rel and rel["tag"] and rel["tag"] != r["last_seen_release"])
    return {"items": rows, "new_count": sum(1 for r in rows if r.get("has_new_release"))}


@router.post("/follows", status_code=201)
async def follow(body: FollowCreate, user: User):
    existing = await _run(user, lambda db: db.table("followed_repositories").select("id"))
    if len(existing) >= MAX_FOLLOWS:
        raise InvalidRequestError(f"You can follow up to {MAX_FOLLOWS} repositories.")
    latest = (await _latest_releases([body.repository_full_name])).get(body.repository_full_name)
    row = {
        **body.model_dump(),
        "user_id": str(user.id),
        # The release that exists when you follow isn't "new" to you.
        "last_seen_release": latest["tag"] if latest else None,
    }
    try:
        data = await _run(user, lambda db: db.table("followed_repositories").insert(row))
    except ConflictError as exc:
        raise ConflictError("You already follow this repository.") from exc
    return data[0]


@router.delete("/follows/{follow_id}", status_code=204)
async def unfollow(follow_id: UUID, user: User):
    data = await _run(
        user, lambda db: db.table("followed_repositories").delete().eq("id", str(follow_id))
    )
    if not data:
        raise NotFoundError("Not following that repository.")
    return Response(status_code=204)


@router.post("/follows/{follow_id}/seen")
async def follow_seen(follow_id: UUID, body: FollowSeen, user: User):
    data = await _run(
        user,
        lambda db: (
            db.table("followed_repositories")
            .update({"last_seen_release": body.release})
            .eq("id", str(follow_id))
        ),
    )
    if not data:
        raise NotFoundError("Not following that repository.")
    return data[0]


# ---- Sharing collections --------------------------------------------------


@router.post("/collections/{collection_id}/share")
async def share_collection(collection_id: UUID, body: ShareUpdate, user: User):
    rows = await _run(
        user,
        lambda db: (
            db.table("collections").select("id, share_slug").eq("id", str(collection_id)).limit(1)
        ),
    )
    if not rows:
        raise NotFoundError("Collection not found.")
    # Keep the same link when sharing is turned off and on again.
    slug = rows[0]["share_slug"] or secrets.token_hex(8)
    data = await _run(
        user,
        lambda db: (
            db.table("collections")
            .update({"is_public": body.public, "share_slug": slug})
            .eq("id", str(collection_id))
        ),
    )
    return {"is_public": data[0]["is_public"], "share_slug": data[0]["share_slug"]}


@router.get("/public/collections/{slug}")
async def public_collection(slug: str, request: Request, response: Response):
    if not (12 <= len(slug) <= 32 and slug.isalnum() and slug.islower()):
        raise NotFoundError("This collection isn't shared or doesn't exist.")
    await enforce_rate_limit(request, "repo", get_settings().rate_limit_default_per_minute)
    async with service_db() as db:
        cols = (
            await db.table("collections")
            .select("id, name, description, created_at, updated_at")
            .eq("share_slug", slug)
            .eq("is_public", True)
            .limit(1)
            .execute()
        ).data
        if not cols:
            raise NotFoundError("This collection isn't shared or doesn't exist.")
        col = cols[0]
        items = (
            await db.table("collection_repositories")
            .select(
                "repository_full_name, repository_url, description, primary_language, stars, added_at"
            )
            .eq("collection_id", col["id"])
            .order("added_at", desc=True)
            .limit(500)
            .execute()
        ).data
    response.headers["Cache-Control"] = "public, max-age=0, s-maxage=60"
    return {
        "name": col["name"],
        "description": col["description"],
        "updated_at": col["updated_at"],
        "items": items,
    }
