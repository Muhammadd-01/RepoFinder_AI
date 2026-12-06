"""Public repository intelligence endpoints (no account needed, CDN-cacheable)."""

import asyncio

from fastapi import APIRouter, Query, Request, Response

from repofinder.core.config import get_settings
from repofinder.core.errors import InvalidRequestError
from repofinder.core.rate_limit import enforce_rate_limit
from repofinder.integrations.github_client import github_client
from repofinder.services import insights, readme_service
from repofinder.services import repository_service as svc

router = APIRouter(tags=["repositories"])
CACHE = "public, max-age=0, s-maxage=1800, stale-while-revalidate=86400"


async def _limited(request: Request):
    await enforce_rate_limit(request, "repo", get_settings().rate_limit_default_per_minute)


@router.get("/repositories/{owner}/{repo}")
async def overview(owner: str, repo: str, request: Request, response: Response):
    full = svc.validate_full_name(owner, repo)
    await _limited(request)
    async with github_client() as gh:
        data = await svc.get_overview(gh, full)
    response.headers["Cache-Control"] = CACHE
    return data


@router.get("/repositories/{owner}/{repo}/structure")
async def structure(owner: str, repo: str, request: Request, response: Response):
    full = svc.validate_full_name(owner, repo)
    await _limited(request)
    async with github_client() as gh:
        data = await svc.get_structure(gh, full)
    response.headers["Cache-Control"] = CACHE
    return data


@router.get("/repositories/{owner}/{repo}/activity")
async def activity(owner: str, repo: str, request: Request, response: Response):
    full = svc.validate_full_name(owner, repo)
    await _limited(request)
    async with github_client() as gh:
        data = await svc.get_activity(gh, full)
    response.headers["Cache-Control"] = (
        "public, max-age=0, s-maxage=600, stale-while-revalidate=3600"
    )
    return data


@router.get("/comparison")
async def comparison(request: Request, response: Response, repos: str = Query(max_length=400)):
    names = [n.strip() for n in repos.split(",") if n.strip()]
    if not 1 <= len(names) <= 3 or len(set(n.lower() for n in names)) != len(names):
        raise InvalidRequestError("Compare between one and three different repositories.")
    fulls = [
        svc.validate_full_name(*n.split("/", 1)) if "/" in n else svc.validate_full_name(n, "")
        for n in names
    ]
    await _limited(request)
    async with github_client() as gh:

        async def one(full: str) -> dict:
            ov, act = await asyncio.gather(svc.get_overview(gh, full), svc.get_activity(gh, full))
            return {
                "repository": ov["repository"],
                "languages": ov["languages"],
                "license": (ov["repository"].get("license") or {}).get("spdx_id"),
                "contributors": act["contributors"],
                "last_commit_at": act["last_commit_at"],
                "commits_last_90_days": act["commits_last_90_days"],
                "commits_last_90_days_capped": act["commits_last_90_days_capped"],
                "latest_release": act["latest_release"],
            }

        items = await asyncio.gather(*(one(f) for f in fulls))
    response.headers["Cache-Control"] = (
        "public, max-age=0, s-maxage=600, stale-while-revalidate=3600"
    )
    return {"items": items}


# --- Insights -------------------------------------------------------------


@router.get("/repositories/{owner}/{repo}/health")
async def health(owner: str, repo: str, request: Request, response: Response):
    full = svc.validate_full_name(owner, repo)
    await _limited(request)
    async with github_client() as gh:
        row = await svc._fetch_overview_data(gh, full)
        act = await svc.get_activity(gh, row["full_name"])
    readme = readme_service.analyze_readme(row.get("readme_content"))
    response.headers["Cache-Control"] = (
        "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400"
    )
    return insights.health_score(row["repository_data"], act, readme)


@router.get("/repositories/{owner}/{repo}/similar")
async def similar(owner: str, repo: str, request: Request, response: Response):
    full = svc.validate_full_name(owner, repo)
    await enforce_rate_limit(request, "search", get_settings().rate_limit_search_per_minute)
    async with github_client() as gh:
        row = await svc._fetch_overview_data(gh, full)
        data = await insights.similar_repositories(gh, row["repository_data"])
    response.headers["Cache-Control"] = (
        "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400"
    )
    return data


@router.get("/repositories/{owner}/{repo}/ask")
async def ask(
    owner: str,
    repo: str,
    request: Request,
    response: Response,
    q: str = Query(min_length=2, max_length=200),
):
    full = svc.validate_full_name(owner, repo)
    await _limited(request)
    async with github_client() as gh:
        row = await svc._fetch_overview_data(gh, full)
    response.headers["Cache-Control"] = CACHE
    return insights.ask_readme(row.get("readme_content"), q)


DEP_MANIFESTS = ("package.json", "requirements.txt", "pyproject.toml")


@router.get("/repositories/{owner}/{repo}/dependencies")
async def dependencies(owner: str, repo: str, request: Request, response: Response):
    full = svc.validate_full_name(owner, repo)
    await _limited(request)
    async with github_client() as gh:
        info = (await gh.get_repository(full)).data
        canonical, branch = info["full_name"], info.get("default_branch") or "HEAD"
        files = await asyncio.gather(*(gh.get_file(canonical, m, branch) for m in DEP_MANIFESTS))
    manifests = {
        m: f.data for m, f in zip(DEP_MANIFESTS, files, strict=True) if isinstance(f.data, str)
    }
    result = await insights.check_dependencies(manifests)
    result["manifests"] = list(manifests)
    response.headers["Cache-Control"] = (
        "public, max-age=0, s-maxage=86400, stale-while-revalidate=86400"
    )
    return result
