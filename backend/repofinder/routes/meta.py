"""Service health. Public, so it says only whether things work; reasons go to the logs."""

import asyncio
import logging

import httpx
from fastapi import APIRouter, Response

from repofinder.core.config import get_settings

router = APIRouter(tags=["meta"])
logger = logging.getLogger(__name__)

_TIMEOUT = httpx.Timeout(5.0)


async def _ok(client: httpx.AsyncClient, name: str, url: str, headers: dict[str, str]) -> bool:
    try:
        resp = await client.get(url, headers=headers)
    except (httpx.HTTPError, httpx.InvalidURL) as exc:
        logger.warning("Health: %s unreachable (%s)", name, type(exc).__name__)
        return False
    if resp.status_code != 200:
        logger.warning("Health: %s returned %s", name, resp.status_code)
    return resp.status_code == 200


@router.get("/health")
async def health(response: Response):
    settings = get_settings()
    missing = settings.missing_required()
    if missing:
        logger.error("Health: missing settings %s", ", ".join(missing))
        return {"status": "degraded"}
    async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
        results = await asyncio.gather(
            # /rate_limit does not count against the rate limit.
            _ok(
                client,
                "GitHub",
                f"{settings.github_api_url}/rate_limit",
                {"Authorization": f"Bearer {settings.github_token}"},
            ),
            _ok(
                client,
                "Supabase",
                f"{settings.supabase_url}/auth/v1/health",
                {"apikey": settings.supabase_public_key},
            ),
        )
    if not all(results):
        return {"status": "degraded"}
    response.headers["Cache-Control"] = "public, max-age=0, s-maxage=15"
    return {"status": "ok"}
