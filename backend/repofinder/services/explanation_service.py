"""Builds the plain-language explanation of a repository.

The default engine is rule-based and only restates facts it was given (GitHub
metadata, README sections, detected technologies). Missing facts stay missing:
the UI shows "Not stated in the README" instead of a guess.

An optional OpenAI-compatible LLM (Ollama, LM Studio, vLLM...) can rewrite the
summary from the same facts when LLM_BASE_URL and LLM_MODEL are set. Any failure
falls back to the rule-based text.
"""

import logging

import httpx

from repofinder.core.config import get_settings

logger = logging.getLogger(__name__)


def _kind(repo: dict, tech: dict | None) -> str | None:
    """A project type only when a concrete signal supports it."""
    topics = set(repo.get("topics") or [])
    names = {t["name"] for t in (tech or {}).get("frameworks", [])} if tech else set()
    if names & {"Flutter / Dart", "React Native", "Expo", "Android", "iOS (Xcode)"}:
        return "mobile app"
    if "Electron" in names:
        return "desktop app"
    if names & {
        "Next.js",
        "Nuxt",
        "Angular",
        "Svelte",
        "SvelteKit",
        "React",
        "Vue",
        "Laravel",
        "Django",
        "Ruby on Rails",
        "Astro",
        "Remix",
    }:
        return "web application"
    if topics & {"library", "sdk", "package"}:
        return "library"
    if topics & {"cli", "command-line", "command-line-tool"}:
        return "command-line tool"
    if topics & {"framework"}:
        return "framework"
    return None


def rule_based_summary(repo: dict, readme: dict, tech: dict | None = None) -> dict:
    owner = repo["owner"]["login"]
    lang = repo.get("language")
    kind = _kind(repo, tech)
    parts = [repo["name"], "is"]
    parts.append(
        f"a {lang} {kind}"
        if lang and kind
        else f"a {kind}"
        if kind
        else f"a {lang} project"
        if lang
        else "a project"
    )
    parts.append(f"by @{owner}.")
    lead = " ".join(parts)
    if repo.get("description"):
        lead += f" Its description: “{repo['description'].strip()}”"

    return {
        "summary": lead,
        "overview": readme.get("overview"),
        "problem": repo.get("description") or readme.get("overview"),
        "audience": readme.get("audience"),
        "motivation": readme.get("motivation"),
        "features": readme.get("features", []),
        "project_type": kind,
        "engine": "rule-based",
    }


async def llm_summary(facts: dict) -> str | None:
    settings = get_settings()
    if not settings.llm_enabled:
        return None
    prompt = (
        "Using ONLY these facts about a GitHub repository, write 2-3 plain sentences explaining what it is, "
        "what problem it solves and who might use it. If a fact is missing, don't invent it.\n\n"
        + str(facts)[:6000]
    )
    headers = {"Authorization": f"Bearer {settings.llm_api_key}"} if settings.llm_api_key else {}
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(15.0)) as client:
            resp = await client.post(
                f"{settings.llm_base_url}/v1/chat/completions",
                headers=headers,
                json={
                    "model": settings.llm_model,
                    "temperature": 0.2,
                    "max_tokens": 220,
                    "messages": [{"role": "user", "content": prompt}],
                },
            )
            resp.raise_for_status()
            return resp.json()["choices"][0]["message"]["content"].strip() or None
    except (httpx.HTTPError, KeyError, IndexError, ValueError) as exc:
        logger.warning("LLM summary failed, using rule-based text: %s", type(exc).__name__)
        return None
