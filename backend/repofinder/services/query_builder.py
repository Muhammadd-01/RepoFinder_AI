"""Turns anything a person types into GitHub repository-search queries.

There is no list of supported topics or keywords: every word that isn't generic
filler is searched. Long natural-language queries are handled by relaxing the
query in stages (see `build_plan`), never by adding language, star or date
filters the person didn't ask for.

GitHub limits respected here: a query is at most 256 characters and has at most
five AND/OR/NOT operators.
"""

import re
from dataclasses import dataclass, field

MAX_QUERY_CHARS = 256
MAX_OPERATORS = 5
MAX_KEYWORDS = 8
MAX_OR_TERMS = 5

# Qualifiers GitHub repository search understands. Anything else that looks
# like "word:value" is treated as plain text.
KNOWN_QUALIFIERS = {
    "archived",
    "created",
    "followers",
    "fork",
    "forks",
    "good-first-issues",
    "help-wanted-issues",
    "in",
    "is",
    "language",
    "license",
    "mirror",
    "org",
    "pushed",
    "repo",
    "size",
    "stars",
    "template",
    "topic",
    "topics",
    "user",
}

# Generic English filler plus words that say nothing about *which* repository
# is wanted ("github", "repo", "project", "looking for"...). This is a filler
# list, not a list of supported subjects: every other word is searched.
STOPWORDS = frozenset(
    """
    a about above after all also am an and any are as at be because been being
    best but by can could did do does doing for from get gets give good great
    had has have having he her here how i if in into is it its just like me
    more most my need needs of on one or our please show so some something
    such than that the their them then there these they this those to too
    use used uses using very want wants was way we well were what when where
    which while who why will with would you your
    find finding looking look search searching
    github repo repos repository repositories project projects
    open-source opensource
    helps help lets let allows allow able someone anyone people person thing
    things stuff kind sort type which's i'm im it's thats that's
    """.split()
)

_TOKEN_RE = re.compile(
    r"""
    (?P<neg>-)?(?P<qual>[A-Za-z-]+):(?P<qval>"[^"]*"|\S+)   # qualifier:value
    | (?P<phrase>"[^"]+")                                    # "quoted phrase"
    | (?P<op>\b(?:AND|OR|NOT)\b)                             # explicit operator
    | (?P<word>[^\s"]+)                                      # anything else
    """,
    re.VERBOSE,
)
# Keep characters that matter in tech names: c++, c#, node.js, vue-router, k8s
_EDGE_PUNCT = re.compile(r"^[^\w+#]+|[^\w+#]+$")


@dataclass
class ParsedQuery:
    keywords: list[str] = field(default_factory=list)
    phrases: list[str] = field(default_factory=list)
    qualifiers: list[str] = field(default_factory=list)
    excluded: list[str] = field(default_factory=list)
    advanced: bool = False  # the person wrote explicit AND/OR/NOT
    raw: str = ""
    dropped_words: list[str] = field(default_factory=list)
    truncated: bool = False


def _clean_word(word: str) -> str:
    return _EDGE_PUNCT.sub("", word).lower()


def parse_query(raw: str) -> ParsedQuery:
    raw = " ".join(raw.split())
    parsed = ParsedQuery(raw=raw)
    candidates: list[str] = []

    for m in _TOKEN_RE.finditer(raw):
        if m.group("qual") is not None:
            name = m.group("qual").lower()
            if name in KNOWN_QUALIFIERS:
                prefix = "-" if m.group("neg") else ""
                parsed.qualifiers.append(f"{prefix}{name}:{m.group('qval')}")
            else:  # e.g. "react:hooks" -> two plain words
                candidates.extend([m.group("qual"), m.group("qval").strip('"')])
        elif m.group("phrase"):
            phrase = m.group("phrase").strip('"').strip()
            if phrase:
                parsed.phrases.append(phrase)
        elif m.group("op"):
            parsed.advanced = True
            candidates.append(m.group("op"))
        else:
            word = m.group("word")
            if word.startswith("-") and len(word) > 1:
                cleaned = _clean_word(word[1:])
                if cleaned:
                    parsed.excluded.append(cleaned)
            else:
                candidates.append(word)

    if parsed.advanced:
        # Respect the person's own boolean query; don't strip or reorder it.
        parsed.keywords = [w for w in candidates if w]
        return parsed

    seen: set[str] = set()
    cleaned = [c for c in (_clean_word(w) for w in candidates) if c]
    meaningful = [w for w in cleaned if w not in STOPWORDS]
    parsed.dropped_words = [w for w in cleaned if w in STOPWORDS]
    # If everything was filler ("show me the best one"), search the words anyway.
    for word in meaningful or cleaned:
        if word not in seen:
            seen.add(word)
            parsed.keywords.append(word)

    if len(parsed.keywords) > MAX_KEYWORDS:
        parsed.keywords = parsed.keywords[:MAX_KEYWORDS]
        parsed.truncated = True
    return parsed


def _quote(value: str) -> str:
    return f'"{value}"'


def _fit(parts: list[str]) -> tuple[str, bool]:
    """Join parts, dropping trailing ones until the query fits GitHub's limit."""
    truncated = False
    while parts and len(" ".join(parts)) > MAX_QUERY_CHARS:
        parts = parts[:-1]
        truncated = True
    return " ".join(parts), truncated


@dataclass(frozen=True)
class QueryStage:
    level: int
    query: str
    description: str
    truncated: bool = False


STAGE_EXACT = 0
STAGE_README = 1
STAGE_FORMS = 2
STAGE_ANY = 3

_SUFFIXES = ("ies", "ing", "ers", "er", "ed", "es", "s")


def word_forms(word: str) -> list[str]:
    """Grammatical forms of a word, so "tracks" also finds "tracker" and "tracking".

    Pure suffix rules (no subject list): the stem, plus -er and -ing forms.
    """
    w = word.lower()
    if len(w) < 4 or not w.isalpha():
        return [word]
    stem = w
    for suf in _SUFFIXES:
        if w.endswith(suf) and len(w) - len(suf) >= 3:
            stem = w[: -len(suf)] + ("y" if suf == "ies" else "")
            break
    if stem.endswith("e") and not stem.endswith("ee"):
        base = stem[:-1]
    else:
        base = stem
    forms = [w, stem, base + "er", base + "ing"]
    out: list[str] = []
    for f in forms:
        if f not in out:
            out.append(f)
    return out


def build_plan(parsed: ParsedQuery, filter_qualifiers: list[str]) -> list[QueryStage]:
    """Queries to try, strictest first. Later stages run only if earlier ones find little.

    0. every keyword must match (GitHub's default fields: name, description, topics)
    1. same, but also search README text
    2. any of the most important keywords may match (OR), README included
    """
    qualifiers = parsed.qualifiers + filter_qualifiers
    phrases = [_quote(p) for p in parsed.phrases]
    excluded = [f"NOT {w}" for w in parsed.excluded[:2]]

    if parsed.advanced:
        query, truncated = _fit(parsed.keywords + phrases + qualifiers)
        return [QueryStage(STAGE_EXACT, query, "Your query, as written", truncated)]

    base = parsed.keywords + phrases
    stages: list[QueryStage] = []

    q0, t0 = _fit(base + excluded + qualifiers)
    stages.append(QueryStage(STAGE_EXACT, q0, "All terms in name, description or topics", t0))

    user_set_in = any(q.lstrip("-").startswith("in:") for q in qualifiers)
    if not user_set_in and base:
        q1, t1 = _fit(base + excluded + qualifiers + ["in:name,description,topics,readme"])
        stages.append(QueryStage(STAGE_README, q1, "All terms, including README text", t1))

    # 2. every keyword, but any grammatical form of it ("tracks" -> track/tracker/tracking)
    budget = MAX_OPERATORS
    groups: list[str] = []
    expanded = False
    for kw in parsed.keywords:
        forms = word_forms(kw)[: budget + 1]
        if len(forms) > 1:
            budget -= len(forms) - 1
            expanded = True
            groups.append("(" + " OR ".join(forms) + ")")
        else:
            groups.append(kw)
    if expanded and base:
        readme = [] if user_set_in else ["in:name,description,topics,readme"]
        q2, t2 = _fit(groups + phrases + qualifiers + readme)
        stages.append(QueryStage(STAGE_FORMS, q2, "All terms, any word form", t2))

    terms = parsed.keywords + phrases
    if len(terms) >= 2:
        # Longer words tend to be the specific ones ("detection" vs "web").
        ranked = sorted(terms, key=lambda t: (-len(t.strip('"')), terms.index(t)))
        top = sorted(ranked[:MAX_OR_TERMS], key=terms.index)
        or_group = "(" + " OR ".join(top) + ")" if len(top) > 1 else top[0]
        readme = [] if user_set_in else ["in:name,description,topics,readme"]
        q3, t3 = _fit([or_group] + qualifiers + readme)
        stages.append(QueryStage(STAGE_ANY, q3, "Any of the main terms", t3))

    return stages
