from datetime import UTC, datetime

import httpx
import pytest

from repofinder.core.errors import InvalidRequestError
from repofinder.routes.contribute import issue_query, summarize_issue
from tests.test_search import RPC

ISSUES = "https://api.github.com/search/issues"
TODAY = datetime(2026, 12, 7, tzinfo=UTC)


def test_issue_query_is_explicit():
    assert issue_query("good-first", today=TODAY) == (
        'is:issue is:open no:assignee archived:false label:"good first issue" updated:>=2026-09-08'
    )
    q = issue_query("any", "C++", "parser, docs!", "octo/hello.js", TODAY)
    assert 'label:"good first issue","help wanted"' in q
    assert q.endswith('repo:octo/hello.js language:"C++" parser docs')


@pytest.mark.parametrize(
    "kwargs",
    [{"repo": "not a repo"}, {"repo": "a/b repo:x/y"}, {"language": 'x" OR label:y'}],
)
def test_issue_query_rejects_injection(kwargs):
    with pytest.raises(InvalidRequestError):
        issue_query("good-first", today=TODAY, **kwargs)


def test_keywords_cannot_add_qualifiers():
    q = issue_query("good-first", keywords="repo:evil/x is:closed a b c d e f", today=TODAY)
    # Colons and slashes split words, and only five words are kept.
    assert "repo:evil" not in q and "is:closed" not in q
    assert q.endswith("repo evil x is closed")


def test_summarize_issue():
    item = {
        "id": 1,
        "number": 7,
        "title": "Fix typo",
        "html_url": "https://github.com/o/r/issues/7",
        "repository_url": "https://api.github.com/repos/o/r",
        "labels": [{"name": "good first issue", "color": "7057ff"}, {"name": "x", "color": "bad;"}],
        "comments": 2,
        "user": {"login": "u", "avatar_url": "https://a"},
        "body": "## Steps\n```js\ncode()\n```\nThe   **readme** has a typo.<!-- hidden -->",
        "created_at": "2026-12-01T00:00:00Z",
        "updated_at": "2026-12-02T00:00:00Z",
    }
    s = summarize_issue(item)
    assert s["repository_full_name"] == "o/r"
    assert s["labels"] == [
        {"name": "good first issue", "color": "7057ff"},
        {"name": "x", "color": None},
    ]
    assert "code()" not in s["excerpt"] and "hidden" not in s["excerpt"]
    assert "typo" in s["excerpt"]


@pytest.fixture
def gh():
    import respx

    with respx.mock(assert_all_called=False) as mock:
        mock.post(RPC).mock(
            return_value=httpx.Response(200, json=[{"allowed": True, "remaining": 9}])
        )
        yield mock


def test_contribute_endpoint_skips_pull_requests(client, gh):
    base = {
        "repository_url": "https://api.github.com/repos/o/r",
        "title": "t",
        "html_url": "https://github.com/o/r/issues/1",
        "labels": [],
    }
    route = gh.get(ISSUES).mock(
        return_value=httpx.Response(
            200,
            json={
                "total_count": 45,
                "items": [{**base, "id": 1}, {**base, "id": 2, "pull_request": {}}],
            },
        )
    )
    resp = client.get("/api/contribute/issues", params={"language": "Python", "sort": "comments"})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert [i["id"] for i in body["items"]] == [1]
    assert body["total_pages"] == 3
    assert "s-maxage" in resp.headers["cache-control"]
    sent = route.calls.last.request.url.params
    assert 'language:"Python"' in sent["q"] and sent["order"] == "asc"


def test_contribute_endpoint_validates(client, gh):
    assert client.get("/api/contribute/issues", params={"repo": "bad name"}).status_code == 422


def test_excerpt_drops_links_checkboxes_and_urls():
    from repofinder.routes.contribute import _excerpt

    body = "- [x] I searched [open issues](https://github.com/o/r/issues) see https://x.y/z ![img](a.png) ok"
    assert _excerpt(body) == "I searched open issues see ok"
