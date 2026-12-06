"""Verifies Supabase access tokens on requests that touch user data.

Tokens signed with asymmetric keys (ES256/RS256, the Supabase default for new
projects) are verified locally against the project's JWKS. The key set is kept
per warm function instance as an optimisation only; a cold start simply fetches
it again. Tokens signed with a legacy shared secret (HS256) are verified by
asking Supabase Auth (`GET /auth/v1/user`), so the backend never needs that secret.

The user ID always comes from the verified token, never from the request body.
"""

import logging
import time
from dataclasses import dataclass, field
from uuid import UUID

import httpx
import jwt
from fastapi import Request

from repofinder.core.config import get_settings
from repofinder.core.errors import ConfigurationError, UnauthorizedError

logger = logging.getLogger(__name__)

ASYMMETRIC_ALGORITHMS = {"ES256", "RS256", "EdDSA"}
JWKS_TTL_SECONDS = 600
JWKS_MIN_REFRESH_SECONDS = 30
AUDIENCE = "authenticated"
_HTTP_TIMEOUT = httpx.Timeout(5.0)
_WWW_AUTH = {"WWW-Authenticate": "Bearer"}


@dataclass(frozen=True)
class AuthUser:
    id: UUID
    email: str | None
    role: str
    # The raw token, forwarded to Supabase so RLS applies as this user.
    access_token: str = field(repr=False)


@dataclass
class _JwksCache:
    keys: dict[str, jwt.PyJWK] = field(default_factory=dict)
    fetched_at: float = 0.0


_jwks_cache = _JwksCache()


def reset_jwks_cache() -> None:
    """For tests."""
    global _jwks_cache
    _jwks_cache = _JwksCache()


def _unauthorized(message: str = "Your session is invalid or has expired. Please sign in again."):
    return UnauthorizedError(message, headers=_WWW_AUTH)


def _supabase_url() -> str:
    url = get_settings().supabase_url
    if not url:
        raise ConfigurationError("Supabase is not configured on the server.")
    return url


async def _fetch_jwks() -> dict[str, jwt.PyJWK]:
    url = f"{_supabase_url()}/auth/v1/.well-known/jwks.json"
    try:
        async with httpx.AsyncClient(timeout=_HTTP_TIMEOUT) as client:
            resp = await client.get(url)
            resp.raise_for_status()
            data = resp.json()
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("Could not fetch Supabase JWKS: %s", type(exc).__name__)
        raise ConfigurationError(
            "Could not verify your session right now. Try again shortly."
        ) from exc

    keys: dict[str, jwt.PyJWK] = {}
    for raw in data.get("keys", []):
        kid = raw.get("kid")
        if not kid:
            continue
        try:
            keys[kid] = jwt.PyJWK(raw)
        except jwt.PyJWTError:
            logger.warning("Skipping unusable JWKS key %s", kid)
    return keys


async def _signing_key(kid: str) -> jwt.PyJWK:
    now = time.monotonic()
    cache = _jwks_cache
    stale = now - cache.fetched_at > JWKS_TTL_SECONDS
    unknown = kid not in cache.keys
    may_refresh = now - cache.fetched_at > JWKS_MIN_REFRESH_SECONDS or not cache.fetched_at

    if stale or (unknown and may_refresh):
        cache.keys = await _fetch_jwks()
        cache.fetched_at = now

    key = cache.keys.get(kid)
    if key is None:
        raise _unauthorized()
    return key


async def _verify_with_jwks(token: str, header: dict) -> dict:
    kid = header.get("kid")
    if not kid:
        raise _unauthorized()
    key = await _signing_key(kid)
    try:
        return jwt.decode(
            token,
            key=key,
            algorithms=[header["alg"]],
            audience=AUDIENCE,
            issuer=f"{_supabase_url()}/auth/v1",
            options={"require": ["exp", "sub", "aud", "iss"]},
            leeway=10,
        )
    except jwt.ExpiredSignatureError as exc:
        raise _unauthorized("Your session has expired. Please sign in again.") from exc
    except jwt.PyJWTError as exc:
        raise _unauthorized() from exc


async def _verify_with_auth_server(token: str) -> dict:
    settings = get_settings()
    if not settings.supabase_public_key:
        raise ConfigurationError("Supabase is not configured on the server.")
    try:
        async with httpx.AsyncClient(timeout=_HTTP_TIMEOUT) as client:
            resp = await client.get(
                f"{_supabase_url()}/auth/v1/user",
                headers={
                    "apikey": settings.supabase_public_key,
                    "Authorization": f"Bearer {token}",
                },
            )
    except httpx.HTTPError as exc:
        raise ConfigurationError(
            "Could not verify your session right now. Try again shortly."
        ) from exc
    if resp.status_code in (401, 403):
        raise _unauthorized()
    if resp.status_code != 200:
        raise ConfigurationError("Could not verify your session right now. Try again shortly.")
    user = resp.json()
    return {"sub": user.get("id"), "email": user.get("email"), "role": user.get("role") or AUDIENCE}


async def verify_access_token(token: str) -> AuthUser:
    try:
        header = jwt.get_unverified_header(token)
    except jwt.PyJWTError as exc:
        raise _unauthorized() from exc

    alg = header.get("alg")
    if alg in ASYMMETRIC_ALGORITHMS:
        claims = await _verify_with_jwks(token, header)
    elif alg == "HS256":
        claims = await _verify_with_auth_server(token)
    else:
        raise _unauthorized()

    if claims.get("role") != AUDIENCE:
        # e.g. an anon or service_role key sent as a user token
        raise _unauthorized()
    try:
        user_id = UUID(str(claims.get("sub")))
    except ValueError as exc:
        raise _unauthorized() from exc

    return AuthUser(id=user_id, email=claims.get("email"), role=claims["role"], access_token=token)


def _bearer_token(request: Request) -> str | None:
    header = request.headers.get("Authorization", "")
    scheme, _, token = header.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return None
    return token.strip()


async def get_current_user(request: Request) -> AuthUser:
    """FastAPI dependency: the signed-in user, or 401."""
    token = _bearer_token(request)
    if token is None:
        raise UnauthorizedError("Sign in to use this feature.", headers=_WWW_AUTH)
    return await verify_access_token(token)


async def get_optional_user(request: Request) -> AuthUser | None:
    """FastAPI dependency: the signed-in user, or None for guests.

    An invalid token is still an error, so a broken session is never silently
    treated as a guest.
    """
    token = _bearer_token(request)
    if token is None:
        return None
    return await verify_access_token(token)
