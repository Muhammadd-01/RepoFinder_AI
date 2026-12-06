"""Repository intelligence: overview, technology & structure, activity.

The overview is cached in Postgres (repository_cache) for a few hours, and
refreshed with ETags so an unchanged repository costs no GitHub quota.
"""

import asyncio
import logging
import re
from datetime import UTC, datetime, timedelta

from repofinder.core.errors import InvalidRequestError, NotFoundError
from repofinder.integrations.github_client import GitHubClient
from repofinder.integrations.supabase_client import service_db
from repofinder.schemas.search import RepoSummary
from repofinder.services import readme_service, structure_service, technology_service
from repofinder.services.explanation_service import llm_summary, rule_based_summary

logger = logging.getLogger(__name__)

CACHE_TTL = timedelta(hours=6)
README_MAX_BYTES = 200_000
_NAME = re.compile(r"^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})/[A-Za-z0-9._-]{1,100}$")
REPO_FIELDS = (
    "id",
    "full_name",
    "name",
    "owner",
    "description",
    "html_url",
    "homepage",
    "language",
    "stargazers_count",
    "forks_count",
    "open_issues_count",
    "subscribers_count",
    "watchers_count",
    "created_at",
    "updated_at",
    "pushed_at",
    "license",
    "topics",
    "archived",
    "fork",
    "disabled",
    "default_branch",
    "size",
    "has_issues",
    "has_wiki",
    "has_discussions",
    "visibility",
    "parent",
    "source",
)


def validate_full_name(owner: str, repo: str) -> str:
    full = f"{owner}/{repo}"
    if not _NAME.match(full) or repo in (".", ".."):
        raise InvalidRequestError("That isn't a valid repository name.")
    return full


def _trim_repo(data: dict) -> dict:
    out = {k: data.get(k) for k in REPO_FIELDS}
    for rel in ("parent", "source"):
        if out.get(rel):
            r = out[rel]
            out[rel] = {
                "full_name": r.get("full_name"),
                "html_url": r.get("html_url"),
                "owner": {
                    "login": r["owner"]["login"],
                    "avatar_url": r["owner"].get("avatar_url"),
                    "html_url": r["owner"].get("html_url"),
                },
            }
    o = data.get("owner") or {}
    out["owner"] = {k: o.get(k) for k in ("login", "avatar_url", "html_url", "type")}
    return out


async def _cache_get(full_name: str) -> dict | None:
    try:
        async with service_db() as db:
            res = (
                await db.table("repository_cache")
                .select("*")
                .ilike("full_name", full_name)
                .limit(1)
                .execute()
            )
        return res.data[0] if res.data else None
    except Exception as exc:  # noqa: BLE001 - cache is optional
        logger.warning("repository_cache read failed: %s", type(exc).__name__)
        return None


async def _cache_put(row: dict) -> None:
    try:
        async with service_db() as db:
            await (
                db.table("repository_cache")
                .upsert(row, on_conflict="github_repository_id")
                .execute()
            )
    except Exception as exc:  # noqa: BLE001
        logger.warning("repository_cache write failed: %s", type(exc).__name__)


async def _fetch_overview_data(gh: GitHubClient, full_name: str) -> dict:
    cached = await _cache_get(full_name)
    now = datetime.now(UTC)
    if cached and datetime.fromisoformat(cached["expires_at"]) > now:
        return cached

    etags = (cached or {}).get("etags") or {}
    repo_resp = await gh.get_repository(full_name, etag=etags.get("repo"))
    if repo_resp.not_modified and cached:
        repo_data = cached["repository_data"]
    else:
        repo_data = _trim_repo(repo_resp.data)
    canonical = repo_data["full_name"]

    readme_resp, lang_resp = await asyncio.gather(
        gh.get_readme(canonical, etag=etags.get("readme")),
        gh.get_languages(canonical, etag=etags.get("languages")),
    )
    readme = cached["readme_content"] if readme_resp.not_modified and cached else readme_resp.data
    if isinstance(readme, str) and len(readme.encode()) > README_MAX_BYTES:
        readme = readme.encode()[:README_MAX_BYTES].decode(errors="ignore")
    languages = (
        cached["language_data"] if lang_resp.not_modified and cached else (lang_resp.data or {})
    )

    row = {
        "github_repository_id": repo_data["id"],
        "full_name": canonical,
        "repository_data": repo_data,
        "readme_content": readme if isinstance(readme, str) else None,
        "language_data": languages,
        "etags": {"repo": repo_resp.etag, "readme": readme_resp.etag, "languages": lang_resp.etag},
        "cached_at": now.isoformat(),
        "expires_at": (now + CACHE_TTL).isoformat(),
    }
    await _cache_put(row)
    return row


async def get_overview(gh: GitHubClient, full_name: str) -> dict:
    row = await _fetch_overview_data(gh, full_name)
    repo = row["repository_data"]
    readme_md = row.get("readme_content")
    readme = readme_service.analyze_readme(readme_md)

    owner_resp = await gh.get_user(repo["owner"]["login"])
    o = owner_resp.data or {}
    owner = {
        k: o.get(k)
        for k in (
            "login",
            "name",
            "avatar_url",
            "html_url",
            "bio",
            "company",
            "blog",
            "location",
            "public_repos",
            "followers",
            "following",
            "type",
            "created_at",
        )
    }

    explanation = rule_based_summary(repo, readme)
    llm = await llm_summary(
        {
            "name": repo["full_name"],
            "description": repo.get("description"),
            "topics": repo.get("topics"),
            "readme_overview": readme.get("overview"),
            "features": [f["text"] for f in readme["features"]],
        }
    )
    if llm:
        explanation["ai_summary"] = llm

    summary = RepoSummary.from_github(
        {
            **repo,
            "stargazers_count": repo.get("stargazers_count"),
            "forks_count": repo.get("forks_count"),
            "open_issues_count": repo.get("open_issues_count"),
        }
    )
    total = sum((row.get("language_data") or {}).values()) or 1
    return {
        "repository": summary.model_dump(mode="json"),
        "watchers": repo.get("subscribers_count"),
        "size_kb": repo.get("size"),
        "has_issues": repo.get("has_issues"),
        "has_discussions": repo.get("has_discussions"),
        "fork_of": repo.get("parent"),
        "original": repo.get("source"),
        "owner": owner,
        "languages": [
            {"name": k, "percent": round(v * 100 / total, 1)}
            for k, v in sorted((row.get("language_data") or {}).items(), key=lambda kv: -kv[1])
        ],
        "explanation": explanation,
        "readme": {"analysis": readme, "markdown": readme_md},
        "cached_at": row["cached_at"],
    }


async def get_structure(gh: GitHubClient, full_name: str) -> dict:
    repo = (await gh.get_repository(full_name)).data
    canonical, branch = repo["full_name"], repo.get("default_branch") or "HEAD"
    tree_resp, lang_resp = await asyncio.gather(
        gh.get_tree(canonical, branch), gh.get_languages(canonical)
    )
    tree_data = tree_resp.data or {}
    tree = [e for e in tree_data.get("tree", []) if isinstance(e, dict) and "path" in e]
    paths = [e["path"] for e in tree]

    wanted = [m for m in technology_service.MANIFESTS if m in paths]
    files = await asyncio.gather(*(gh.get_file(canonical, m, branch) for m in wanted))
    manifests = {m: f.data for m, f in zip(wanted, files, strict=True) if isinstance(f.data, str)}

    tech = technology_service.detect_technologies(paths, manifests, lang_resp.data or {})
    structure = structure_service.explain_structure(tree, bool(tree_data.get("truncated")))

    hints = []
    if ".env.example" in paths or ".env.sample" in paths:
        env_file = ".env.example" if ".env.example" in paths else ".env.sample"
        hints.append(
            {
                "kind": "env",
                "text": f"The repository includes {env_file}: copy it to .env and fill in the values.",
                "source": f"file: {env_file}",
            }
        )
    for name, cmd in technology_service.package_json_scripts(manifests.get("package.json")).items():
        if name in ("dev", "start", "build", "test", "serve"):
            hints.append(
                {
                    "kind": "run" if name in ("dev", "start", "serve") else "other",
                    "command": f"npm run {name}",
                    "text": cmd,
                    "source": "package.json scripts",
                }
            )
    return {
        "technologies": tech,
        "structure": structure,
        "install_hints": hints,
        "project_type": rule_based_summary(repo, {}, tech)["project_type"],
    }


def _count_from_link(link: str | None, fallback: int) -> int:
    if link:
        m = re.search(r'[?&]page=(\d+)>;\s*rel="last"', link)
        if m:
            return int(m.group(1))
    return fallback


async def get_activity(gh: GitHubClient, full_name: str) -> dict:
    repo = (await gh.get_repository(full_name)).data
    canonical = repo["full_name"]
    since = (
        (datetime.now(UTC) - timedelta(days=90))
        .isoformat(timespec="seconds")
        .replace("+00:00", "Z")
    )
    commits_resp, recent_resp, contrib_resp, release_resp = await asyncio.gather(
        gh.list_commits(canonical, per_page=10),
        gh.list_commits(canonical, per_page=100, since=since),
        gh.request(
            f"/repos/{canonical}/contributors",
            params={"per_page": 1, "anon": "true"},
            allow_statuses=(403, 204),
        ),
        gh.request(f"/repos/{canonical}/releases/latest", allow_statuses=(404,)),
    )
    commits = [
        {
            "sha": c["sha"][:7],
            "message": (c["commit"]["message"] or "").splitlines()[0][:200],
            "author": (c.get("author") or {}).get("login") or c["commit"]["author"].get("name"),
            "date": c["commit"]["author"].get("date"),
            "url": c.get("html_url"),
        }
        for c in (commits_resp.data or [])
    ]
    recent = len(recent_resp.data or [])
    contributors = None
    if contrib_resp.status == 200:
        contributors = _count_from_link(
            contrib_resp.headers.get("link"), len(contrib_resp.data or [])
        )
    release = release_resp.data if release_resp.status == 200 else None
    return {
        "archived": repo.get("archived"),
        "fork": repo.get("fork"),
        "pushed_at": repo.get("pushed_at"),
        "open_issues": repo.get("open_issues_count"),
        "last_commit_at": commits[0]["date"] if commits else None,
        "recent_commits": commits,
        "commits_last_90_days": recent,
        "commits_last_90_days_capped": recent >= 100,
        "contributors": contributors,
        "latest_release": {
            "name": release.get("name") or release.get("tag_name"),
            "published_at": release.get("published_at"),
            "url": release.get("html_url"),
        }
        if release
        else None,
        "note": "These are activity signals, not a verdict on whether the project is maintained.",
    }


def ensure_found(data):
    if data is None:
        raise NotFoundError("Repository not found.")
    return data
