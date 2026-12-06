"""App-level rate limiting, stored in Postgres (no shared memory on Vercel).

Runs only on CDN cache misses, so cached searches cost nothing. If the database
is unreachable the request is allowed (fail open) and the failure is logged:
GitHub's own limits still protect the token.
"""

import logging

from fastapi import Request
from postgrest import APIError

from repofinder.core.errors import RateLimitedError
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


async def enforce_rate_limit(request: Request, bucket: str, limit: int, window_seconds: int = 60):
    key = f"{bucket}:ip:{client_ip(request)}"
    try:
        async with service_db() as db:
            result = await db.rpc(
                "check_rate_limit",
                {"p_key": key, "p_limit": limit, "p_window_seconds": window_seconds},
            ).execute()
    except (APIError, Exception) as exc:  # noqa: BLE001 - never block search on a limiter outage
        logger.warning("Rate limiter unavailable, allowing request: %s", type(exc).__name__)
        return
    row = (result.data or [{}])[0]
    if row.get("allowed") is False:
        raise RateLimitedError(
            "You're searching very quickly. Wait a minute and try again.",
            details={"retry_after": window_seconds},
            headers={"Retry-After": str(window_seconds)},
        )
