"""Health and service-status endpoints."""

import asyncio
import logging

import httpx
from fastapi import APIRouter

from repofinder.core.config import get_settings

router = APIRouter(tags=["meta"])
logger = logging.getLogger(__name__)

_TIMEOUT = httpx.Timeout(5.0)


async def _check_github(client: httpx.AsyncClient) -> dict:
    settings = get_settings()
    if not settings.github_token:
        return {"ok": False, "reason": "GITHUB_TOKEN is not set"}
    try:
        # /rate_limit does not count against the rate limit.
        resp = await client.get(
            f"{settings.github_api_url}/rate_limit",
            headers={
                "Authorization": f"Bearer {settings.github_token}",
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
            },
        )
    except httpx.HTTPError as exc:
        return {"ok": False, "reason": f"GitHub unreachable: {type(exc).__name__}"}
    if resp.status_code == 401:
        return {"ok": False, "reason": "GitHub rejected the token (401)"}
    if resp.status_code != 200:
        return {"ok": False, "reason": f"GitHub returned {resp.status_code}"}
    resources = resp.json().get("resources", {})
    return {
        "ok": True,
        "rate_limit": {
            name: {k: resources.get(name, {}).get(k) for k in ("limit", "remaining", "reset")}
            for name in ("core", "search")
        },
    }


async def _check_supabase(client: httpx.AsyncClient) -> dict:
    settings = get_settings()
    if not settings.supabase_url or not settings.supabase_public_key:
        return {"ok": False, "reason": "SUPABASE_URL or SUPABASE_PUBLISHABLE_KEY is not set"}
    try:
        resp = await client.get(
            f"{settings.supabase_url}/auth/v1/health",
            headers={"apikey": settings.supabase_public_key},
        )
    except httpx.HTTPError as exc:
        return {"ok": False, "reason": f"Supabase unreachable: {type(exc).__name__}"}
    if resp.status_code != 200:
        return {"ok": False, "reason": f"Supabase returned {resp.status_code}"}
    return {"ok": True}


@router.get("/health")
async def health():
    """Reports configuration and connectivity. Never returns secret values."""
    settings = get_settings()
    async with httpx.AsyncClient(timeout=_TIMEOUT) as client:
        github, supabase = await asyncio.gather(_check_github(client), _check_supabase(client))
    missing = settings.missing_required()
    return {
        "status": "ok" if not missing and github["ok"] and supabase["ok"] else "degraded",
        "missing_config": missing,
        "github": github,
        "supabase": supabase,
        "llm_enabled": settings.llm_enabled,
    }
