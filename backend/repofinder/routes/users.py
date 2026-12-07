"""The signed-in user's profile and settings. Every query runs as the user (RLS)."""

from typing import Annotated

from fastapi import APIRouter, Depends
from postgrest import APIError

from repofinder.core.errors import InvalidRequestError, NotFoundError
from repofinder.core.rate_limit import limit_writes
from repofinder.core.security import AuthUser, get_current_user
from repofinder.integrations.supabase_client import map_db_error, user_db
from repofinder.schemas.users import Me, Profile, ProfileUpdate, SettingsUpdate, UserSettings

router = APIRouter(prefix="/users/me", tags=["users"], dependencies=[Depends(limit_writes)])

CurrentUser = Annotated[AuthUser, Depends(get_current_user)]

PROFILE_COLUMNS = "id,username,full_name,avatar_url,created_at,updated_at"
SETTINGS_COLUMNS = "theme,preferred_view,default_sort,updated_at"


def _one(rows: list[dict], what: str) -> dict:
    if not rows:
        # The sign-up trigger creates both rows, so this means a broken account.
        raise NotFoundError(f"Your {what} could not be found.")
    return rows[0]


@router.get("", response_model=Me)
async def get_me(user: CurrentUser) -> Me:
    try:
        async with user_db(user) as db:
            profile = await db.table("profiles").select(PROFILE_COLUMNS).limit(1).execute()
            settings = await db.table("user_settings").select(SETTINGS_COLUMNS).limit(1).execute()
    except APIError as exc:
        raise map_db_error(exc) from exc
    return Me(
        id=user.id,
        email=user.email,
        profile=Profile(**_one(profile.data, "profile")),
        settings=UserSettings(**_one(settings.data, "settings")),
    )


@router.patch("/profile", response_model=Profile)
async def update_profile(body: ProfileUpdate, user: CurrentUser) -> Profile:
    changes = body.model_dump(exclude_unset=True)
    if not changes:
        raise InvalidRequestError("Nothing to update.")
    try:
        async with user_db(user) as db:
            result = await db.table("profiles").update(changes).eq("id", str(user.id)).execute()
    except APIError as exc:
        if exc.code == "23505":
            raise InvalidRequestError("That username is already taken.") from exc
        raise map_db_error(exc) from exc
    return Profile(**_one(result.data, "profile"))


@router.patch("/settings", response_model=UserSettings)
async def update_settings(body: SettingsUpdate, user: CurrentUser) -> UserSettings:
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    if not changes:
        raise InvalidRequestError("Nothing to update.")
    try:
        async with user_db(user) as db:
            result = (
                await db.table("user_settings")
                .update(changes)
                .eq("user_id", str(user.id))
                .execute()
            )
    except APIError as exc:
        raise map_db_error(exc) from exc
    row = _one(result.data, "settings")
    return UserSettings(
        **{k: row[k] for k in ("theme", "preferred_view", "default_sort", "updated_at")}
    )
