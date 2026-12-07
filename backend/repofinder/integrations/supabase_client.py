"""Supabase database access through PostgREST (part of the Supabase Python SDK).

Two clients, never mixed:

* user_db(user): publishable key + the user's own JWT. Postgres sees the
  `authenticated` role and RLS limits every query to that user's rows.
* service_db(): the secret key. Bypasses RLS. Only for server-owned tables
  (repository_cache, api_rate_limits) and the rate-limit function.
"""

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import httpx
from postgrest import APIError, AsyncPostgrestClient

from repofinder.core.config import get_settings
from repofinder.core.errors import (
    AppError,
    ConfigurationError,
    ConflictError,
    ForbiddenError,
    InvalidRequestError,
    NotFoundError,
    UpstreamError,
)
from repofinder.core.security import AuthUser

_TIMEOUT = httpx.Timeout(8.0)


def _rest_url() -> str:
    settings = get_settings()
    if not settings.supabase_url:
        raise ConfigurationError("Supabase is not configured on the server.")
    return f"{settings.supabase_url}/rest/v1"


def _headers(api_key: str, bearer: str) -> dict[str, str]:
    headers = {
        "Accept": "application/json",
        "Content-Type": "application/json",
        "apikey": api_key,
    }
    # New-style secret keys (sb_secret_...) are not JWTs and go only in apikey;
    # legacy keys and user tokens go in Authorization as well.
    if bearer:
        headers["Authorization"] = f"Bearer {bearer}"
    return headers


@asynccontextmanager
async def _client(api_key: str, bearer: str) -> AsyncIterator[AsyncPostgrestClient]:
    headers = _headers(api_key, bearer)
    async with httpx.AsyncClient(
        base_url=_rest_url(), headers=headers, timeout=_TIMEOUT
    ) as http_client:
        yield AsyncPostgrestClient(_rest_url(), headers=headers, http_client=http_client)


@asynccontextmanager
async def user_db(user: AuthUser) -> AsyncIterator[AsyncPostgrestClient]:
    key = get_settings().supabase_public_key
    if not key:
        raise ConfigurationError("Supabase is not configured on the server.")
    async with _client(key, user.access_token) as client:
        yield client


@asynccontextmanager
async def service_db() -> AsyncIterator[AsyncPostgrestClient]:
    key = get_settings().supabase_server_key
    if not key:
        raise ConfigurationError("Supabase is not configured on the server.")
    bearer = key if key.startswith("eyJ") else ""
    async with _client(key, bearer) as client:
        yield client


class RowLimitError(InvalidRequestError):
    """The user has the most rows this table allows."""


# Postgres / PostgREST error codes -> API errors
_CODE_MAP: dict[str, type[AppError]] = {
    "42501": ForbiddenError,  # insufficient privilege / RLS violation
    "23505": ConflictError,  # unique violation
    "23503": InvalidRequestError,  # foreign key violation
    "23514": InvalidRequestError,  # check violation
    "22P02": InvalidRequestError,  # invalid text representation
    "P0001": RowLimitError,  # raised by the row-cap triggers
    "PGRST116": NotFoundError,  # .single() matched no rows
}

_MESSAGES: dict[type[AppError], str] = {
    ForbiddenError: "You don't have access to that.",
    ConflictError: "That already exists.",
    InvalidRequestError: "Some of the values are not valid.",
    NotFoundError: "Not found.",
    RowLimitError: "You've reached the limit for this list. Remove something first.",
}


def map_db_error(exc: APIError) -> AppError:
    """Turns a PostgREST error into an API error without leaking SQL details."""
    error_cls = _CODE_MAP.get(exc.code or "")
    if error_cls is None:
        return UpstreamError("The database request failed. Try again shortly.")
    return error_cls(_MESSAGES[error_cls])
