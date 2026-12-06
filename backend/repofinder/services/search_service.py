"""Repository search: runs the query plan against GitHub and shapes the result."""

import math
from collections import Counter
from typing import Literal

from repofinder.core.errors import InvalidRequestError
from repofinder.integrations.github_client import GitHubClient
from repofinder.schemas.search import (
    CategoryCount,
    MatchInfo,
    RankedRepo,
    RepoSummary,
    SearchFilters,
    SearchMeta,
    SearchResponse,
    SortOption,
)
from repofinder.services import ranking
from repofinder.services.query_builder import QueryStage, build_plan, parse_query

GITHUB_RESULT_CAP = 1000  # GitHub search never returns results past the 1,000th
RELAX_BELOW = 10  # move to the next stage when a stage finds fewer than this


def _max_page(total: int, per_page: int) -> int:
    return max(1, math.ceil(min(total, GITHUB_RESULT_CAP) / per_page))


def _related_topics(items: list[RepoSummary], keywords: list[str], limit: int = 8) -> list[str]:
    """Topics common in these results that the person didn't search for: refinement ideas."""
    counts = Counter(t for item in items for t in item.topics)
    skip = {k.lower() for k in keywords}
    return [t for t, n in counts.most_common(limit * 2) if n >= 2 and t not in skip][:limit]


async def search_repositories(
    github: GitHubClient,
    *,
    query: str,
    filters: SearchFilters,
    sort: SortOption = "best-match",
    order: str = "desc",
    page: int = 1,
    per_page: int = 20,
    stage: int | None = None,
    match: Literal["best", "all"] = "all",
) -> SearchResponse:
    parsed = parse_query(query)
    if not (parsed.keywords or parsed.phrases or parsed.qualifiers):
        raise InvalidRequestError("Type something to search for.")

    filter_qualifiers = filters.to_qualifiers()
    plan = build_plan(parsed, filter_qualifiers)
    github_sort = None if sort == "best-match" else sort

    if page * per_page > GITHUB_RESULT_CAP:
        raise InvalidRequestError(
            f"GitHub only exposes the first {GITHUB_RESULT_CAP:,} results of a search. "
            "Narrow it with more terms or filters."
        )

    async def run(s: QueryStage):
        resp = await github.search_repositories(
            s.query, sort=github_sort, order=order, per_page=per_page, page=page
        )
        return s, resp.data

    if stage is not None:
        # Later pages reuse the stage the first page settled on, so paging is consistent.
        chosen = next((s for s in plan if s.level == stage), None)
        if chosen is None:
            raise InvalidRequestError("That search stage doesn't apply to this query.")
        chosen, data = await run(chosen)
    else:
        chosen, data = await run(plan[0])
        for next_stage in plan[1:]:
            if page != 1 or data.get("total_count", 0) >= RELAX_BELOW:
                break
            candidate, candidate_data = await run(next_stage)
            if candidate_data.get("total_count", 0) > data.get("total_count", 0):
                chosen, data = candidate, candidate_data

    summaries = [RepoSummary.from_github(i) for i in data.get("items", [])]
    keywords = parsed.keywords + [p.lower() for p in parsed.phrases]
    hidden, fallback = 0, False
    if match == "best" and keywords and summaries:
        dumped = [s.model_dump() for s in summaries]
        kept, hidden, fallback = ranking.best_matches(
            dumped, keywords, keep_order=sort != "best-match"
        )
        order_ids = [k["id"] for k in kept]
        by_id = {s.id: s for s in summaries}
        summaries = [by_id[i] for i in order_ids]
    items = []
    for s in summaries:
        d = s.model_dump()
        m = ranking.score(d, keywords) if keywords else None
        items.append(
            RankedRepo(
                **d,
                category=ranking.categorize(d),
                match=MatchInfo(**m.__dict__) if m else None,
            )
        )
    cat_counts = Counter(i.category for i in items)
    categories = [CategoryCount(name=n, count=c) for n, c in cat_counts.most_common()]
    total = int(data.get("total_count", 0))
    accessible = min(total, GITHUB_RESULT_CAP)

    notices: list[str] = []
    if chosen.level > 0:
        notices.append(
            "Few repositories matched every term, so results are broadened: "
            f"{chosen.description.lower()}."
        )
    if total > GITHUB_RESULT_CAP:
        notices.append(
            f"GitHub reports {total:,} matches; its search API exposes only the first "
            f"{GITHUB_RESULT_CAP:,}. Add terms or filters to narrow them."
        )
    if data.get("incomplete_results"):
        notices.append("GitHub's search timed out partway, so some matches may be missing.")
    if match == "best" and hidden:
        notices.append(
            f"Best matches is on: {hidden} result{'s' if hidden != 1 else ''} on this page "
            + (
                "that matched under half your terms were hidden."
                if fallback
                else "that didn't match every term were hidden."
            )
        )
    if parsed.truncated or chosen.truncated:
        notices.append("Your search was long, so only the first terms were used.")

    return SearchResponse(
        items=items,
        categories=categories,
        total_count=total,
        accessible_count=accessible,
        page=page,
        per_page=per_page,
        total_pages=_max_page(total, per_page) if total else 0,
        incomplete_results=bool(data.get("incomplete_results")),
        related_topics=_related_topics(items, parsed.keywords),
        notices=notices,
        meta=SearchMeta(
            query=parsed.raw,
            effective_query=chosen.query,
            stage=chosen.level,
            stage_description=chosen.description,
            relaxed=chosen.level > 0,
            keywords=parsed.keywords,
            ignored_words=parsed.dropped_words,
            truncated=parsed.truncated or chosen.truncated,
            filters_applied=filter_qualifiers,
            sort=sort,
            order=order,
            match_mode=match,
            hidden_count=hidden,
            partial_fallback=fallback,
        ),
    )
