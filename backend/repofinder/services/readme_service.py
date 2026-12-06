"""Extracts facts from a README. Everything returned is quoted or lifted from the
README itself, with the heading it came from; nothing is generated."""

import re
from dataclasses import dataclass, field

from markdown_it import MarkdownIt

_md = MarkdownIt("commonmark").enable("table")

SHELL_LANGS = {
    "",
    "bash",
    "sh",
    "shell",
    "console",
    "zsh",
    "powershell",
    "ps1",
    "ps",
    "cmd",
    "bat",
    "batch",
    "terminal",
    "shell-session",
    "text",
    "fish",
}

INSTALL_HEADINGS = re.compile(
    r"install|getting started|get started|setup|set up|quick ?start|usage|running|run locally|"
    r"how to run|development|build|deploy|requirements|prerequisites|dependencies|configuration",
    re.I,
)
PREREQ_HEADINGS = re.compile(r"prerequisite|requirement|dependencies|before you begin", re.I)
FEATURE_HEADINGS = re.compile(
    r"feature|highlight|what (it|this) (does|can)|capabilit|functionality", re.I
)
ABOUT_HEADINGS = re.compile(r"about|overview|introduction|what is|description", re.I)
WHY_HEADINGS = re.compile(r"\bwhy\b|motivation|background|the problem|goals?", re.I)
AUDIENCE_HEADINGS = re.compile(r"who (is|it'?s) (this|it) for|audience|use cases?|who should", re.I)

_BADGE_LINE = re.compile(r"^\s*(\[!\[|!\[|<img|<a |<p |<div|<h\d|<br|<picture|<source)", re.I)
_HTML_TAG = re.compile(r"<[^>]+>")
_MD_IMAGE = re.compile(r"!\[[^\]]*\]\([^)]*\)")
_MD_LINK = re.compile(r"\[([^\]]+)\]\([^)]*\)")
# A sentence inside a code block ("Open the URL in your browser."), not a command.
_PROSE = re.compile(r"^[A-Z][a-z]+(\s+\S+){4,}[.!:]$")

COMMAND_KINDS = [
    (
        "env",
        re.compile(r"^(cp|copy|mv)\s+\S*\.env|^export\s+\w+=|^set\s+\w+=|^\$env:|\.env\b", re.I),
    ),
    (
        "install",
        re.compile(
            r"^(git clone|npm (i|install|ci)\b|yarn( install)?$|yarn add|pnpm (i|install)|bun (i|install)|"
            r"pip3? install|python3? -m pip install|poetry install|uv (sync|pip)|pipenv install|conda (install|env create)|"
            r"composer (install|require|create-project)|bundle install|gem install|go (get|install|mod download)|"
            r"cargo (build|install)|flutter pub get|dart pub get|mvn (install|package)|gradle(w)? build|\./gradlew build|"
            r"dotnet (restore|build)|brew install|apt(-get)? install|choco install|winget install|docker pull|"
            r"npx \S+ (init|create)|npm create|npm init|yarn create|pnpm create)",
            re.I,
        ),
    ),
    (
        "run",
        re.compile(
            r"^(npm (run|start|test)|yarn (dev|start|run|test)|pnpm (dev|start|run)|bun (run|dev)|node |deno |"
            r"python3? \S+\.py|python3? -m |uvicorn |flask run|streamlit run|gunicorn |php artisan (serve|migrate)|"
            r"php -S|rails (s|server)|bin/rails|go run|cargo run|flutter run|dart run|java -jar|mvn spring-boot:run|"
            r"\./gradlew bootRun|dotnet run|docker(-| )compose up|docker run|make( |$)|\./\S+)",
            re.I,
        ),
    ),
]


@dataclass
class Section:
    heading: str
    level: int
    paragraphs: list[str] = field(default_factory=list)
    bullets: list[str] = field(default_factory=list)
    code: list[tuple[str, str]] = field(default_factory=list)  # (lang, content)


def _clean_inline(text: str) -> str:
    text = _MD_IMAGE.sub("", text)
    text = _MD_LINK.sub(r"\1", text)
    text = _HTML_TAG.sub("", text)
    text = re.sub(r"[*_`]{1,3}", "", text)
    return " ".join(text.split())


def parse_sections(markdown: str) -> list[Section]:
    tokens = _md.parse(markdown or "")
    sections = [Section(heading="", level=0)]
    i = 0
    while i < len(tokens):
        tok = tokens[i]
        if tok.type == "heading_open":
            heading = _clean_inline(tokens[i + 1].content)
            sections.append(Section(heading=heading, level=int(tok.tag[1])))
            i += 3
            continue
        current = sections[-1]
        if tok.type == "paragraph_open":
            raw = tokens[i + 1].content
            in_list = i > 0 and tokens[i - 1].type == "list_item_open"
            text = _clean_inline(raw)
            if text and not _BADGE_LINE.match(raw.strip()):
                (current.bullets if in_list else current.paragraphs).append(text)
            i += 3
            continue
        if tok.type in ("fence", "code_block"):
            current.code.append(((tok.info or "").strip().split(" ")[0].lower(), tok.content))
        i += 1
    return sections


def _first(sections: list[Section], pattern: re.Pattern) -> Section | None:
    return next((s for s in sections if s.heading and pattern.search(s.heading)), None)


def _commands(code: str) -> list[str]:
    out = []
    for line in code.splitlines():
        line = line.strip()
        if not line or line.startswith(("#", "//", "REM ")):
            continue
        line = re.sub(r"^(\$|>|PS>|PS [^>]*>)\s*", "", line)
        if _PROSE.match(line):
            continue
        if line:
            out.append(line)
    return out


def classify_command(cmd: str) -> str:
    for kind, pattern in COMMAND_KINDS:
        if pattern.search(cmd):
            return kind
    return "other"


def extract_overview(sections: list[Section], limit: int = 700) -> str | None:
    """The README's own introduction: text before the first sub-heading, or an About section."""
    candidates = sections[:2]  # preamble and the title section
    about = _first(sections, ABOUT_HEADINGS)
    if about:
        candidates.append(about)
    for section in candidates:
        text = " ".join(p for p in section.paragraphs if len(p) > 30)
        if text:
            return text[:limit].rsplit(" ", 1)[0] + "…" if len(text) > limit else text
    return None


def extract_install(sections: list[Section], max_steps: int = 25) -> dict:
    steps: list[dict] = []
    prereqs: list[dict] = []
    seen: set[str] = set()
    # A sub-section ("On local:") belongs to the install section above it.
    install_level: int | None = None
    for s in sections:
        if not s.heading:
            continue
        if install_level is not None and s.level <= install_level:
            install_level = None
        if INSTALL_HEADINGS.search(s.heading):
            if install_level is None:
                install_level = s.level
        elif install_level is None:
            continue
        if PREREQ_HEADINGS.search(s.heading):
            prereqs.extend({"text": b, "source": f"README: {s.heading}"} for b in s.bullets[:10])
        for lang, content in s.code:
            if lang not in SHELL_LANGS:
                continue
            for cmd in _commands(content):
                if cmd in seen or len(cmd) > 300:
                    continue
                seen.add(cmd)
                steps.append(
                    {
                        "command": cmd,
                        "kind": classify_command(cmd),
                        "source": f"README: {s.heading}",
                    }
                )
    return {"prerequisites": prereqs[:15], "steps": steps[:max_steps]}


def analyze_readme(markdown: str | None) -> dict:
    if not markdown:
        return {
            "has_readme": False,
            "overview": None,
            "features": [],
            "motivation": None,
            "audience": None,
            "install": {"prerequisites": [], "steps": []},
            "headings": [],
        }
    sections = parse_sections(markdown)
    features = _first(sections, FEATURE_HEADINGS)
    why = _first(sections, WHY_HEADINGS)
    audience = _first(sections, AUDIENCE_HEADINGS)
    return {
        "has_readme": True,
        "overview": extract_overview(sections),
        "features": [
            {"text": b, "source": f"README: {features.heading}"} for b in features.bullets[:12]
        ]
        if features
        else [],
        "motivation": {"text": " ".join(why.paragraphs)[:600], "source": f"README: {why.heading}"}
        if why and why.paragraphs
        else None,
        "audience": {
            "text": " ".join(audience.paragraphs + audience.bullets)[:600],
            "source": f"README: {audience.heading}",
        }
        if audience and (audience.paragraphs or audience.bullets)
        else None,
        "install": extract_install(sections),
        "headings": [s.heading for s in sections if s.heading and s.level <= 3][:40],
    }
