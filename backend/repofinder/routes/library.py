"""Bookmarks, collections, history, recently viewed and dashboard.

Every query runs with the user's own token, so Row Level Security limits it to
their rows; the user_id written is always the verified one.
"""

from datetime import UTC, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response
from postgrest import APIError

from repofinder.core.errors import ConflictError, InvalidRequestError, NotFoundError
from repofinder.core.rate_limit import limit_writes
from repofinder.core.security import AuthUser, get_current_user
from repofinder.integrations.supabase_client import RowLimitError, map_db_error, user_db
from repofinder.schemas.library import (
    BookmarkCreate,
    BookmarkUpdate,
    CollectionCreate,
    CollectionItemCreate,
    CollectionUpdate,
    SearchHistoryCreate,
    ViewCreate,
)

router = APIRouter(tags=["library"], dependencies=[Depends(limit_writes)])
User = Annotated[AuthUser, Depends(get_current_user)]


def _like(term: str) -> str:
    # Escape PostgREST/LIKE specials so the search term is matched literally.
    cleaned = "".join(c for c in term if c not in ',()*%_\\"')
    return f"*{cleaned.strip()[:100]}*"


async def _run(user: AuthUser, build):
    try:
        async with user_db(user) as db:
            return (await build(db).execute()).data
    except APIError as exc:
        raise map_db_error(exc) from exc


# ---- Bookmarks ----------------------------------------------------------


@router.get("/bookmarks")
async def list_bookmarks(user: User, q: Annotated[str | None, Query(max_length=100)] = None):
    def build(db):
        query = db.table("bookmarks").select("*").order("created_at", desc=True).limit(500)
        if q and q.strip():
            p = _like(q)
            query = query.or_(
                f"repository_full_name.ilike.{p},description.ilike.{p},personal_note.ilike.{p}"
            )
        return query

    return {"items": await _run(user, build)}


@router.post("/bookmarks", status_code=201)
async def create_bookmark(body: BookmarkCreate, user: User):
    row = {**body.model_dump(), "user_id": str(user.id)}
    try:
        data = await _run(user, lambda db: db.table("bookmarks").insert(row))
    except ConflictError as exc:
        raise ConflictError("You've already saved this repository.") from exc
    return data[0]


@router.patch("/bookmarks/{bookmark_id}")
async def update_bookmark(bookmark_id: UUID, body: BookmarkUpdate, user: User):
    data = await _run(
        user, lambda db: db.table("bookmarks").update(body.model_dump()).eq("id", str(bookmark_id))
    )
    if not data:
        raise NotFoundError("Bookmark not found.")
    return data[0]


@router.delete("/bookmarks/{bookmark_id}", status_code=204)
async def delete_bookmark(bookmark_id: UUID, user: User):
    data = await _run(user, lambda db: db.table("bookmarks").delete().eq("id", str(bookmark_id)))
    if not data:
        raise NotFoundError("Bookmark not found.")
    return Response(status_code=204)


# ---- Collections --------------------------------------------------------


@router.get("/collections")
async def list_collections(user: User, q: Annotated[str | None, Query(max_length=100)] = None):
    def build(db):
        query = (
            db.table("collections")
            .select("*, collection_repositories(count)")
            .order("updated_at", desc=True)
            .limit(200)
        )
        if q and q.strip():
            p = _like(q)
            query = query.or_(f"name.ilike.{p},description.ilike.{p}")
        return query

    rows = await _run(user, build)
    for r in rows:
        r["repository_count"] = (r.pop("collection_repositories", None) or [{"count": 0}])[0][
            "count"
        ]
    return {"items": rows}


@router.post("/collections", status_code=201)
async def create_collection(body: CollectionCreate, user: User):
    try:
        data = await _run(
            user,
            lambda db: db.table("collections").insert(
                {**body.model_dump(), "user_id": str(user.id)}
            ),
        )
    except ConflictError as exc:
        raise ConflictError("You already have a collection with that name.") from exc
    return {**data[0], "repository_count": 0}


@router.get("/collections/{collection_id}")
async def get_collection(collection_id: UUID, user: User):
    rows = await _run(
        user,
        lambda db: (
            db.table("collections")
            .select("*, collection_repositories(*)")
            .eq("id", str(collection_id))
            .limit(1)
        ),
    )
    if not rows:
        raise NotFoundError("Collection not found.")
    col = rows[0]
    col["items"] = sorted(
        col.pop("collection_repositories") or [], key=lambda r: r["added_at"], reverse=True
    )
    return col


@router.patch("/collections/{collection_id}")
async def update_collection(collection_id: UUID, body: CollectionUpdate, user: User):
    changes = body.model_dump(exclude_unset=True)
    if not changes:
        raise InvalidRequestError("Nothing to update.")
    if "name" in changes and changes["name"] is not None:
        changes["name"] = changes["name"].strip()
    try:
        data = await _run(
            user, lambda db: db.table("collections").update(changes).eq("id", str(collection_id))
        )
    except ConflictError as exc:
        raise ConflictError("You already have a collection with that name.") from exc
    if not data:
        raise NotFoundError("Collection not found.")
    return data[0]


@router.delete("/collections/{collection_id}", status_code=204)
async def delete_collection(collection_id: UUID, user: User):
    data = await _run(
        user, lambda db: db.table("collections").delete().eq("id", str(collection_id))
    )
    if not data:
        raise NotFoundError("Collection not found.")
    return Response(status_code=204)


@router.post("/collections/{collection_id}/repositories", status_code=201)
async def add_to_collection(collection_id: UUID, body: CollectionItemCreate, user: User):
    row = {**body.model_dump(), "collection_id": str(collection_id), "user_id": str(user.id)}
    try:
        data = await _run(user, lambda db: db.table("collection_repositories").insert(row))
    except ConflictError as exc:
        raise ConflictError("That repository is already in this collection.") from exc
    except RowLimitError:
        raise
    except InvalidRequestError as exc:  # FK: collection missing or not the user's
        raise NotFoundError("Collection not found.") from exc
    await _run(
        user,
        lambda db: (
            db.table("collections")
            .update({"updated_at": datetime.now(UTC).isoformat()})
            .eq("id", str(collection_id))
        ),
    )
    return data[0]


@router.delete("/collections/{collection_id}/repositories/{item_id}", status_code=204)
async def remove_from_collection(collection_id: UUID, item_id: UUID, user: User):
    data = await _run(
        user,
        lambda db: (
            db.table("collection_repositories")
            .delete()
            .eq("id", str(item_id))
            .eq("collection_id", str(collection_id))
        ),
    )
    if not data:
        raise NotFoundError("Item not found.")
    return Response(status_code=204)


# ---- Search history & recently viewed ----------------------------------


@router.get("/history")
async def list_history(user: User, limit: Annotated[int, Query(ge=1, le=200)] = 50):
    return {
        "items": await _run(
            user,
            lambda db: (
                db.table("search_history").select("*").order("created_at", desc=True).limit(limit)
            ),
        )
    }


@router.post("/history", status_code=201)
async def add_history(body: SearchHistoryCreate, user: User):
    row = {**body.model_dump(), "query": body.query.strip(), "user_id": str(user.id)}
    return (await _run(user, lambda db: db.table("search_history").insert(row)))[0]


@router.delete("/history/{entry_id}", status_code=204)
async def delete_history_entry(entry_id: UUID, user: User):
    await _run(user, lambda db: db.table("search_history").delete().eq("id", str(entry_id)))
    return Response(status_code=204)


@router.delete("/history", status_code=204)
async def clear_history(user: User):
    await _run(user, lambda db: db.table("search_history").delete().eq("user_id", str(user.id)))
    return Response(status_code=204)


@router.get("/views")
async def list_views(user: User, limit: Annotated[int, Query(ge=1, le=100)] = 20):
    return {
        "items": await _run(
            user,
            lambda db: (
                db.table("recently_viewed").select("*").order("viewed_at", desc=True).limit(limit)
            ),
        )
    }


@router.post("/views", status_code=201)
async def record_view(body: ViewCreate, user: User):
    row = {**body.model_dump(), "user_id": str(user.id), "viewed_at": datetime.now(UTC).isoformat()}
    data = await _run(
        user,
        lambda db: db.table("recently_viewed").upsert(
            row, on_conflict="user_id,repository_full_name"
        ),
    )
    return data[0] if data else row


@router.delete("/views", status_code=204)
async def clear_views(user: User):
    await _run(user, lambda db: db.table("recently_viewed").delete().eq("user_id", str(user.id)))
    return Response(status_code=204)


# ---- Dashboard ----------------------------------------------------------


@router.get("/dashboard")
async def dashboard(user: User):
    try:
        async with user_db(user) as db:
            stats = (await db.table("user_dashboard_stats").select("*").execute()).data
            langs = (
                await db.table("user_language_stats")
                .select("*")
                .order("repositories", desc=True)
                .limit(10)
                .execute()
            ).data
            views = (
                await db.table("recently_viewed")
                .select("*")
                .order("viewed_at", desc=True)
                .limit(8)
                .execute()
            ).data
            searches = (
                await db.table("search_history")
                .select("*")
                .order("created_at", desc=True)
                .limit(8)
                .execute()
            ).data
            favorites = (
                await db.table("bookmarks")
                .select("*")
                .order("created_at", desc=True)
                .limit(6)
                .execute()
            ).data
            top_b = (
                await db.table("bookmarks")
                .select("repository_full_name,repository_url,primary_language,stars")
                .order("stars", desc=True)
                .limit(8)
                .execute()
            ).data
            top_v = (
                await db.table("recently_viewed")
                .select("repository_full_name,repository_url,primary_language,stars")
                .not_.is_("stars", "null")
                .order("stars", desc=True)
                .limit(8)
                .execute()
            ).data
    except APIError as exc:
        raise map_db_error(exc) from exc

    merged: dict[str, dict] = {}
    for r in top_b + top_v:
        merged.setdefault(r["repository_full_name"].lower(), r)
    popular = sorted(merged.values(), key=lambda r: r.get("stars") or 0, reverse=True)[:8]
    return {
        "stats": stats[0]
        if stats
        else {
            "total_searches": 0,
            "saved_repositories": 0,
            "collections": 0,
            "viewed_repositories": 0,
        },
        "languages": langs,
        "recently_viewed": views,
        "recent_searches": searches,
        "favorites": favorites,
        "popular_discovered": popular,
    }
