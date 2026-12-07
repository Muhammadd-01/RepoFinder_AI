"""App-level rate limiting, stored in Postgres (no shared memory on Vercel).

Runs only on CDN cache misses, so cached searches cost nothing. If the database
is unreachable the request is allowed (fail open, except for sign-up) and the failure is logged:
GitHub's own limits still protect the token.
"""

import logging

from fastapi import Request
from postgrest import APIError

from repofinder.core.config import get_settings
from repofinder.core.errors import ConfigurationError, RateLimitedError
from repofinder.integrations.supabase_client import service_db

logger = logging.getLogger(__name__)


def client_ip(request: Request) -> str:
    # Vercel sets x-forwarded-for / x-real-ip; the first hop is the visitor.
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        return forwarded.split(",")[0].strip()[:64]
    real = request.headers.get("x-real-ip")
    if real:
        return real.strip()[:64]
    return request.client.host if request.client else "unknown"


async def limit_writes(request: Request):
    """Router dependency: caps how fast one visitor can change data. Reads are free."""
    if request.method not in ("GET", "HEAD", "OPTIONS"):
        await enforce_rate_limit(request, "write", get_settings().rate_limit_default_per_minute)


async def enforce_rate_limit(
    request: Request,
    bucket: str,
    limit: int,
    window_seconds: int = 60,
    *,
    fail_open: bool = True,
):
    key = f"{bucket}:ip:{client_ip(request)}"
    try:
        async with service_db() as db:
            result = await db.rpc(
                "check_rate_limit",
                {"p_key": key, "p_limit": limit, "p_window_seconds": window_seconds},
            ).execute()
    except (APIError, Exception) as exc:  # noqa: BLE001 - never block search on a limiter outage
        logger.warning("Rate limiter unavailable: %s", type(exc).__name__)
        if fail_open:
            return
        raise ConfigurationError("Rate limiter unavailable.") from exc
    row = (result.data or [{}])[0]
    if row.get("allowed") is False:
        raise RateLimitedError(
            "You're going very fast. Wait a little and try again.",
            details={"retry_after": window_seconds},
            headers={"Retry-After": str(window_seconds)},
        )
