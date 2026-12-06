"""Relevance scoring and categorisation of search results.

GitHub's "best match" order mixes text relevance with signals we can't see, and
often ranks a repository that mentions one of your words above one that matches
all of them. Here every result is scored on two visible things:

* coverage: how many of your search terms (in any word form) appear in its
  name, description or topics;
* popularity: stars, on a log scale so 50k stars doesn't drown out 5k.

"Best matches" keeps the repositories that match every term (falling back to
most terms when too few do) and orders them by that score.

Categories are assigned from concrete signals (topics, description words,
language). A repository with no clear signal is "Other", never guessed.
"""

import math
import re
from dataclasses import dataclass

from repofinder.services.query_builder import word_forms

MIN_EXACT = 3  # if fewer full matches than this, fall back to partial matches
PARTIAL_COVERAGE = 0.5

# Category -> signal words looked for in topics and description (whole words).
CATEGORIES: list[tuple[str, tuple[str, ...]]] = [
    (
        "Awesome list",
        ("awesome", "awesome-list", "curated list", "resources", "roadmap", "cheatsheet"),
    ),
    (
        "AI & ML",
        (
            "ai",
            "machine-learning",
            "deep-learning",
            "llm",
            "neural",
            "gpt",
            "nlp",
            "computer-vision",
            "pytorch",
            "tensorflow",
            "chatbot",
            "rag",
            "agents",
            "ai-agents",
            "transformers",
            "yolo",
        ),
    ),
    (
        "Mobile app",
        (
            "android",
            "ios",
            "flutter",
            "react-native",
            "mobile",
            "expo",
            "swiftui",
            "kotlin-android",
        ),
    ),
    (
        "Browser extension",
        ("chrome-extension", "browser-extension", "firefox-addon", "extension", "userscript"),
    ),
    ("Desktop app", ("electron", "desktop", "tauri", "gtk", "qt", "windows-app", "macos-app")),
    (
        "Editor plugin",
        (
            "vscode-extension",
            "vscode",
            "vim",
            "neovim",
            "nvim",
            "emacs",
            "obsidian-plugin",
            "jetbrains-plugin",
            "sublime-text",
            "anki-addon",
            "anki",
        ),
    ),
    (
        "Security",
        (
            "security",
            "privacy",
            "pentest",
            "pentesting",
            "honeypot",
            "osint",
            "malware",
            "vulnerability",
            "cybersecurity",
            "encryption",
        ),
    ),
    (
        "Productivity",
        (
            "productivity",
            "time-tracking",
            "time-tracker",
            "time tracker",
            "habit-tracker",
            "habits",
            "todo",
            "notes",
            "note-taking",
            "pomodoro",
            "calendar",
            "quantified-self",
            "tracker",
            "reminder",
        ),
    ),
    ("Game", ("game", "gamedev", "game-engine", "unity", "godot", "minecraft", "roguelike")),
    ("CLI tool", ("cli", "command-line", "terminal", "tui", "shell-script")),
    (
        "DevOps & infra",
        (
            "docker",
            "kubernetes",
            "devops",
            "terraform",
            "ci",
            "monitoring",
            "self-hosted",
            "homelab",
            "infrastructure",
            "ansible",
        ),
    ),
    ("Bot", ("bot", "discord-bot", "telegram-bot", "slack-bot", "whatsapp-bot")),
    ("Template / starter", ("template", "boilerplate", "starter", "starter-kit", "scaffold")),
    (
        "Data & analytics",
        ("data", "analytics", "dashboard", "etl", "visualization", "database", "sql"),
    ),
    ("API / backend", ("api", "rest-api", "graphql", "backend", "server", "microservices")),
    (
        "Library / SDK",
        ("library", "sdk", "package", "framework", "plugin", "npm-package", "component-library"),
    ),
    (
        "Web app",
        (
            "website",
            "web-app",
            "webapp",
            "saas",
            "react",
            "nextjs",
            "vue",
            "laravel",
            "django",
            "crm",
            "cms",
            "ecommerce",
            "portfolio",
        ),
    ),
]


def _haystack(item: dict) -> str:
    topics = " ".join(t.replace("-", " ") for t in item.get("topics") or [])
    return " ".join(
        [
            (item.get("name") or "").replace("-", " ").replace("_", " "),
            item.get("description") or "",
            topics,
        ]
    ).lower()


def categorize(item: dict) -> str:
    topics = {t.lower() for t in item.get("topics") or []}
    text = f" {(item.get('description') or '').lower()} {(item.get('name') or '').lower()} "
    for name, signals in CATEGORIES:
        for s in signals:
            if s in topics or re.search(
                rf"(?<![\w-]){re.escape(s.replace('-', ' '))}(?![\w-])", text
            ):
                return name
    return "Other"


@dataclass
class Match:
    matched: list[str]
    terms: int
    coverage: float
    exact: bool
    score: float


def score(item: dict, keywords: list[str]) -> Match:
    hay = _haystack(item)
    matched = [
        k for k in keywords if any(form in hay for form in word_forms(k)) or k.lower() in hay
    ]
    coverage = len(matched) / len(keywords) if keywords else 1.0
    stars = item.get("stars") or item.get("stargazers_count") or 0
    popularity = min(1.0, math.log10(stars + 1) / 5)  # 100k stars = 1.0
    return Match(
        matched=matched,
        terms=len(keywords),
        coverage=round(coverage, 3),
        exact=bool(keywords) and len(matched) == len(keywords),
        score=round(coverage * 0.7 + popularity * 0.3, 4),
    )


def best_matches(
    items: list[dict], keywords: list[str], keep_order: bool
) -> tuple[list[dict], int, bool]:
    """Filter to the closest matches. Returns (items, hidden_count, fell_back_to_partial).

    keep_order: the person chose a sort (stars, updated...), so filter but don't re-sort.
    """
    scored = [(i, score(i, keywords)) for i in items]
    exact = [p for p in scored if p[1].exact]
    fallback = len(exact) < MIN_EXACT
    kept = exact if not fallback else [p for p in scored if p[1].coverage >= PARTIAL_COVERAGE]
    if not kept:
        kept = scored
    if not keep_order:
        kept = sorted(kept, key=lambda p: -p[1].score)
    return [i for i, _ in kept], len(items) - len(kept), fallback
