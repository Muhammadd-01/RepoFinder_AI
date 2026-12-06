"""Deeper repository insights: health score, similar repositories, README Q&A and
dependency freshness. Everything is computed from data shown alongside it; each
number comes with the reason it got that value.
"""

import asyncio
import json
import logging
import re
import tomllib
from datetime import UTC, datetime

import httpx

from repofinder.integrations.github_client import GitHubClient
from repofinder.schemas.search import RepoSummary
from repofinder.services import readme_service
from repofinder.services.query_builder import STOPWORDS, parse_query, word_forms

logger = logging.getLogger(__name__)


# ---------------------------------------------------------------------------
# Health score
# ---------------------------------------------------------------------------


def _days_since(iso: str | None, now: datetime) -> int | None:
    if not iso:
        return None
    return (now - datetime.fromisoformat(iso.replace("Z", "+00:00"))).days


def _band(value, bands, default):
    for limit, points in bands:
        if value >= limit:
            return points
    return default


def health_score(repo: dict, activity: dict, readme: dict, now: datetime | None = None) -> dict:
    """0-100 score from visible signals. Weights sum to 100."""
    now = now or datetime.now(UTC)
    parts = []

    def add(key, label, weight, points, detail):
        parts.append(
            {"key": key, "label": label, "weight": weight, "points": points, "detail": detail}
        )

    last = _days_since(activity.get("last_commit_at") or repo.get("pushed_at"), now)
    if repo.get("archived"):
        add("recency", "Recent activity", 25, 0, "Archived: the owner marked it read-only.")
    elif last is None:
        add("recency", "Recent activity", 25, 30, "No commit date available.")
    else:
        pts = (
            100
            if last <= 30
            else 80
            if last <= 90
            else 60
            if last <= 180
            else 35
            if last <= 365
            else 10
        )
        add(
            "recency",
            "Recent activity",
            25,
            pts,
            f"Last commit {last} day{'s' if last != 1 else ''} ago.",
        )

    commits = activity.get("commits_last_90_days") or 0
    capped = activity.get("commits_last_90_days_capped")
    add(
        "momentum",
        "Commit momentum",
        15,
        _band(commits, [(100, 100), (30, 85), (10, 65), (1, 40)], 0),
        f"{commits}{'+' if capped else ''} commits in the last 90 days.",
    )

    contributors = activity.get("contributors")
    if contributors is None:
        add("community", "Contributors", 20, 50, "GitHub didn't report a contributor count.")
    else:
        add(
            "community",
            "Contributors",
            20,
            _band(contributors, [(50, 100), (10, 80), (3, 55)], 30),
            f"{contributors} contributor{'s' if contributors != 1 else ''}.",
        )

    stars = repo.get("stargazers_count") or repo.get("stars") or 0
    issues = repo.get("open_issues_count") or repo.get("open_issues") or 0
    ratio = issues / (stars + 10)
    add(
        "issues",
        "Open issue load",
        10,
        100 if ratio < 0.02 else 80 if ratio < 0.05 else 60 if ratio < 0.15 else 35,
        f"{issues} open issues and pull requests for {stars} stars.",
    )

    doc = 0
    notes = []
    if readme.get("has_readme"):
        doc += 40
        notes.append("README")
    if readme.get("overview"):
        doc += 20
        notes.append("introduction")
    if readme.get("install", {}).get("steps"):
        doc += 25
        notes.append("install commands")
    if readme.get("features"):
        doc += 15
        notes.append("feature list")
    add(
        "docs",
        "Documentation",
        15,
        doc,
        ("Has " + ", ".join(notes) + ".") if notes else "No README found.",
    )

    lic = (repo.get("license") or {}).get("spdx_id")
    has_license = bool(lic and lic != "NOASSERTION")
    add(
        "license",
        "License",
        10,
        100 if has_license else 0,
        f"Licensed {lic}." if has_license else "No recognised license: reuse rights are unclear.",
    )

    release = activity.get("latest_release")
    rel_days = _days_since((release or {}).get("published_at"), now) if release else None
    add(
        "releases",
        "Releases",
        5,
        100 if rel_days is not None and rel_days <= 365 else 60 if release else 30,
        f"Latest release {rel_days} days ago."
        if rel_days is not None
        else "Has releases."
        if release
        else "No published releases.",
    )

    total = round(sum(p["weight"] * p["points"] for p in parts) / 100)
    grade = (
        "A"
        if total >= 85
        else "B"
        if total >= 70
        else "C"
        if total >= 55
        else "D"
        if total >= 40
        else "E"
    )
    return {
        "score": total,
        "grade": grade,
        "parts": parts,
        "note": "Computed from public signals. A low score isn't proof a project is bad, only that these signals are weak.",
    }


# ---------------------------------------------------------------------------
# Similar repositories
# ---------------------------------------------------------------------------

MIN_SIMILAR_STARS = 20  # keeps empty and spam repositories out
_GENERIC_TOPICS = {"hacktoberfest", "opensource", "open-source", "awesome", "github"}


async def similar_repositories(gh: GitHubClient, repo: dict, limit: int = 8) -> dict:
    full_name = repo["full_name"]
    # Topics the description or name also mention are the most specific ones
    # ("crm" for a Laravel CRM), so they go first; otherwise keep GitHub's order.
    text = f"{repo.get('name') or ''} {repo.get('description') or ''}".lower()
    raw = [t for t in repo.get("topics") or [] if t not in _GENERIC_TOPICS]
    topics = sorted(raw, key=lambda t: (t.replace("-", " ") not in text, raw.index(t)))
    lang = repo.get("language")
    lang_q = [f'language:"{lang}"'] if lang else []
    attempts: list[tuple[list[str], str]] = []
    if len(topics) >= 2:
        attempts.append(
            ([f"topic:{topics[0]}", f"topic:{topics[1]}"], f"topics {topics[0]} and {topics[1]}")
        )
    if topics:
        attempts.append(([f"topic:{topics[0]}"] + lang_q, f"topic {topics[0]}"))
    words = parse_query(repo.get("description") or "").keywords[:3]
    if words:
        attempts.append((words + lang_q, "words from its description: " + ", ".join(words)))

    seen = {full_name.lower()}
    found: list[dict] = []
    basis: list[str] = []
    for parts, why in attempts:
        if len(found) >= limit:
            break
        data = (
            await gh.search_repositories(
                " ".join(parts + [f"stars:>={MIN_SIMILAR_STARS}"]),
                sort="stars",
                order="desc",
                per_page=limit + 2,
                page=1,
            )
        ).data
        added = False
        for item in data.get("items", []):
            if item["full_name"].lower() in seen:
                continue
            seen.add(item["full_name"].lower())
            summary = RepoSummary.from_github(item).model_dump(mode="json")
            summary["shared_topics"] = sorted(set(topics) & set(item.get("topics") or []))[:5]
            found.append(summary)
            added = True
            if len(found) >= limit:
                break
        if added:
            basis.append(why)
    return {"items": found, "basis": basis}


# ---------------------------------------------------------------------------
# Ask the README (extractive: answers are quoted passages, never generated)
# ---------------------------------------------------------------------------

# Words that frame a question but say nothing about the subject.
_QUESTION_WORDS = frozenset(
    "does do is are can could will support supports supported work works working possible "
    "there have has any way able run runs need needed require required tell about".split()
)
_SENT = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9`\"'(])")


def _passages(markdown: str) -> list[dict]:
    out = []
    for s in readme_service.parse_sections(markdown):
        heading = s.heading or "Introduction"
        for p in s.paragraphs:
            for sent in _SENT.split(p):
                if 25 <= len(sent) <= 600:
                    out.append({"text": sent.strip(), "heading": heading, "kind": "text"})
        for b in s.bullets:
            if len(b) >= 8:
                out.append({"text": b, "heading": heading, "kind": "bullet"})
        for lang, code in s.code:
            snippet = code.strip()
            if snippet and len(snippet) <= 800:
                out.append({"text": snippet, "heading": heading, "kind": "code", "lang": lang})
    return out


def ask_readme(markdown: str | None, question: str, limit: int = 3) -> dict:
    if not markdown:
        return {"answers": [], "message": "This repository has no README to answer from."}
    terms = [
        t for t in parse_query(question).keywords if t not in STOPWORDS and t not in _QUESTION_WORDS
    ]
    if not terms:
        return {
            "answers": [],
            "message": "Ask about something specific, like “docker” or “license”.",
        }
    forms = {t: word_forms(t) for t in terms}
    scored = []
    for p in _passages(markdown):
        text = f"{p['heading']} {p['text']}".lower()
        hits = [t for t, fs in forms.items() if any(f in text for f in fs)]
        if not hits:
            continue
        heading_bonus = (
            0.3 if any(f in p["heading"].lower() for fs in forms.values() for f in fs) else 0
        )
        scored.append((len(hits) / len(terms) + heading_bonus, hits, p))
    scored.sort(key=lambda x: -x[0])
    answers = [
        {**p, "matched": hits, "score": round(score, 2), "source": f"README: {p['heading']}"}
        for score, hits, p in scored[:limit]
    ]
    return {
        "answers": answers,
        "terms": terms,
        "message": None if answers else "The README doesn't mention this.",
    }


# ---------------------------------------------------------------------------
# Dependency freshness (npm and PyPI)
# ---------------------------------------------------------------------------

MAX_DEPS = 30
STALE_DAYS = 730
_PY_SPEC = re.compile(r"^\s*([A-Za-z0-9][A-Za-z0-9._-]*)\s*(?:\[[^\]]*\])?\s*(.*)$")
_VERSION_NUM = re.compile(r"(\d+)(?:\.(\d+))?")


def declared_dependencies(filename: str, content: str) -> list[dict]:
    """(name, declared spec) pairs from npm and Python manifests."""
    deps: list[dict] = []
    try:
        if filename == "package.json":
            data = json.loads(content)
            for section in ("dependencies", "devDependencies"):
                for name, spec in (data.get(section) or {}).items():
                    if isinstance(spec, str):
                        deps.append(
                            {
                                "name": name,
                                "spec": spec,
                                "ecosystem": "npm",
                                "dev": section == "devDependencies",
                            }
                        )
        elif filename in ("requirements.txt", "pyproject.toml"):
            lines = (
                content.splitlines()
                if filename == "requirements.txt"
                else list(tomllib.loads(content).get("project", {}).get("dependencies", []))
            )
            for line in lines:
                line = line.split("#", 1)[0].split(";", 1)[0].strip()
                if not line or line.startswith("-"):
                    continue
                m = _PY_SPEC.match(line)
                if m:
                    deps.append(
                        {
                            "name": m.group(1),
                            "spec": m.group(2).strip() or "*",
                            "ecosystem": "pypi",
                            "dev": False,
                        }
                    )
    except (ValueError, tomllib.TOMLDecodeError):
        return []
    return deps


def _major(version: str | None) -> int | None:
    if not version:
        return None
    m = _VERSION_NUM.search(version)
    return int(m.group(1)) if m else None


async def _lookup(client: httpx.AsyncClient, dep: dict) -> dict:
    name = dep["name"]
    try:
        if dep["ecosystem"] == "npm":
            # Abbreviated metadata: far smaller than the full document. Its
            # "modified" time is the package's last registry update.
            r = await client.get(
                f"https://registry.npmjs.org/{name.replace('/', '%2F')}",
                headers={"Accept": "application/vnd.npm.install-v1+json"},
            )
            if r.status_code != 200:
                return {}
            doc = r.json()
            latest = (doc.get("dist-tags") or {}).get("latest")
            return {
                "latest": latest,
                "published": doc.get("modified"),
                "deprecated": ((doc.get("versions") or {}).get(latest) or {}).get("deprecated"),
            }
        r = await client.get(f"https://pypi.org/pypi/{name}/json")
        if r.status_code != 200:
            return {}
        doc = r.json()
        files = doc.get("urls") or []
        return {
            "latest": (doc.get("info") or {}).get("version"),
            "published": files[0].get("upload_time_iso_8601") if files else None,
            "deprecated": None,
        }
    except (httpx.HTTPError, ValueError) as exc:
        logger.info("registry lookup failed for %s: %s", name, type(exc).__name__)
        return {}


async def check_dependencies(manifests: dict[str, str], now: datetime | None = None) -> dict:
    now = now or datetime.now(UTC)
    deps: list[dict] = []
    for filename, content in manifests.items():
        deps.extend(declared_dependencies(filename, content))
    truncated = len(deps) > MAX_DEPS
    deps = deps[:MAX_DEPS]
    sem = asyncio.Semaphore(8)

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(6.0), headers={"User-Agent": "RepoFinder"}
    ) as client:

        async def one(dep):
            async with sem:
                return dep, await _lookup(client, dep)

        results = await asyncio.gather(*(one(d) for d in deps))

    out = []
    for dep, info in results:
        flags = []
        age = _days_since(info.get("published"), now) if info.get("published") else None
        if info.get("deprecated"):
            flags.append("deprecated")
        declared, latest = _major(dep["spec"]), _major(info.get("latest"))
        if declared is not None and latest is not None and latest > declared:
            flags.append("major behind")
        if age is not None and age > STALE_DAYS:
            flags.append("no release in 2+ years")
        if not info:
            flags.append("not found in registry")
        out.append(
            {
                **dep,
                "latest": info.get("latest"),
                "latest_published": info.get("published"),
                "days_since_release": age,
                "deprecated_message": info.get("deprecated")
                if isinstance(info.get("deprecated"), str)
                else None,
                "flags": flags,
            }
        )
    out.sort(key=lambda d: (-len(d["flags"]), d["name"]))
    return {
        "dependencies": out,
        "checked": len(out),
        "flagged": sum(1 for d in out if d["flags"]),
        "truncated": truncated,
        "supported": ["package.json", "requirements.txt", "pyproject.toml"],
    }
