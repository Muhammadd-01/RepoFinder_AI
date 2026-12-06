import json
from urllib.parse import parse_qs, urlparse

import httpx
import pytest
import respx

SEARCH = "https://api.github.com/search/repositories"
RPC = "https://example.supabase.co/rest/v1/rpc/check_rate_limit"


def repo(i, topics=()):
    return {
        "id": i,
        "name": f"r{i}",
        "full_name": f"o/r{i}",
        "html_url": f"https://github.com/o/r{i}",
        "owner": {
            "login": "o",
            "avatar_url": "https://avatars.githubusercontent.com/u/1",
            "html_url": "https://github.com/o",
            "type": "User",
        },
        "description": "d",
        "language": "Python",
        "stargazers_count": 5,
        "forks_count": 1,
        "open_issues_count": 0,
        "created_at": "2020-01-01T00:00:00Z",
        "updated_at": "2026-01-01T00:00:00Z",
        "pushed_at": "2026-01-01T00:00:00Z",
        "license": {"spdx_id": "MIT", "name": "MIT License"},
        "topics": list(topics),
        "archived": False,
        "fork": False,
        "default_branch": "main",
        "homepage": "",
    }


def result(total, n=None, incomplete=False, topics=()):
    n = min(total, 20) if n is None else n
    return {
        "total_count": total,
        "incomplete_results": incomplete,
        "items": [repo(i, topics) for i in range(n)],
    }


def queries(route):
    return [parse_qs(urlparse(str(c.request.url)).query)["q"][0] for c in route.calls]


@pytest.fixture
def allow_rate_limit():
    with respx.mock(assert_all_called=False) as mock:
        mock.post(RPC).mock(
            return_value=httpx.Response(200, json=[{"allowed": True, "remaining": 9}])
        )
        yield mock


def test_search_is_public_and_cacheable(client, allow_rate_limit):
    allow_rate_limit.get(SEARCH).mock(return_value=httpx.Response(200, json=result(500)))
    resp = client.get("/api/search", params={"q": "laravel crm"})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["total_count"] == 500 and len(body["items"]) == 20
    assert body["meta"]["stage"] == 0 and body["meta"]["relaxed"] is False
    assert body["items"][0]["owner"]["login"] == "o"
    assert "s-maxage=600" in resp.headers["Cache-Control"]


def test_relaxes_when_strict_query_finds_little(client, allow_rate_limit):
    route = allow_rate_limit.get(SEARCH).mock(
        side_effect=[
            httpx.Response(200, json=result(0)),
            httpx.Response(200, json=result(2)),
            httpx.Response(200, json=result(340)),
        ]
    )
    body = client.get(
        "/api/search", params={"q": "A website that detects objects using a camera"}
    ).json()
    sent = queries(route)
    assert sent[0] == "website detects objects camera"
    assert "in:name,description,topics,readme" in sent[1]
    assert " OR " in sent[2]
    assert body["meta"]["stage"] == 2 and body["meta"]["relaxed"] is True
    assert body["total_count"] == 340
    assert any("broadened" in n for n in body["notices"])
    assert body["meta"]["ignored_words"] == ["a", "that", "using", "a"]


def test_later_pages_reuse_the_chosen_stage(client, allow_rate_limit):
    route = allow_rate_limit.get(SEARCH).mock(return_value=httpx.Response(200, json=result(340)))
    client.get("/api/search", params={"q": "website detects objects camera", "page": 2, "stage": 2})
    assert route.call_count == 1
    assert " OR " in queries(route)[0]


def test_filters_are_optional_and_only_added_when_given(client, allow_rate_limit):
    route = allow_rate_limit.get(SEARCH).mock(return_value=httpx.Response(200, json=result(50)))
    client.get("/api/search", params={"q": "crm"})
    assert queries(route)[0] == "crm"
    client.get(
        "/api/search",
        params={
            "q": "crm",
            "language": "PHP",
            "min_stars": 10,
            "include_forks": "true",
            "archived": "exclude",
            "pushed_after": "2025-01-01",
            "owner": "laravel",
        },
    )
    q = queries(route)[1]
    for part in (
        "language:PHP",
        "stars:>=10",
        "fork:true",
        "archived:false",
        "pushed:>=2025-01-01",
        "user:laravel",
    ):
        assert part in q


def test_sort_is_passed_only_when_chosen(client, allow_rate_limit):
    route = allow_rate_limit.get(SEARCH).mock(return_value=httpx.Response(200, json=result(50)))
    client.get("/api/search", params={"q": "crm"})
    client.get("/api/search", params={"q": "crm", "sort": "stars", "order": "asc"})
    first, second = (parse_qs(urlparse(str(c.request.url)).query) for c in route.calls)
    assert "sort" not in first
    assert second["sort"] == ["stars"] and second["order"] == ["asc"]


def test_explains_the_1000_result_cap(client, allow_rate_limit):
    allow_rate_limit.get(SEARCH).mock(return_value=httpx.Response(200, json=result(48213)))
    body = client.get("/api/search", params={"q": "react"}).json()
    assert body["accessible_count"] == 1000
    assert body["total_pages"] == 50
    assert any("48,213" in n for n in body["notices"])


def test_pages_past_the_cap_are_refused(client, allow_rate_limit):
    resp = client.get("/api/search", params={"q": "react", "page": 51, "per_page": 20})
    assert resp.status_code == 422
    assert "1,000" in resp.json()["error"]["message"]


def test_incomplete_results_are_reported(client, allow_rate_limit):
    allow_rate_limit.get(SEARCH).mock(
        return_value=httpx.Response(200, json=result(50, incomplete=True))
    )
    body = client.get("/api/search", params={"q": "react"}).json()
    assert body["incomplete_results"] is True


def test_related_topics_suggest_refinements(client, allow_rate_limit):
    allow_rate_limit.get(SEARCH).mock(
        return_value=httpx.Response(200, json=result(50, topics=("crm", "laravel", "php")))
    )
    body = client.get("/api/search", params={"q": "crm"}).json()
    assert body["related_topics"] == ["laravel", "php"]


@pytest.mark.parametrize(
    "params",
    [
        {"q": ""},
        {"q": "x" * 257},
        {"q": "crm", "language": "php;drop"},
        {"q": "crm", "owner": "-bad"},
        {"q": "crm", "sort": "random"},
        {"q": "crm", "per_page": 500},
    ],
)
def test_invalid_input_is_rejected_before_calling_github(client, allow_rate_limit, params):
    route = allow_rate_limit.get(SEARCH)
    assert client.get("/api/search", params=params).status_code == 422
    assert not route.called


def test_app_rate_limit_returns_429(client):
    with respx.mock(assert_all_called=False) as mock:
        mock.post(RPC).mock(
            return_value=httpx.Response(200, json=[{"allowed": False, "remaining": 0}])
        )
        github = mock.get(SEARCH)
        resp = client.get("/api/search", params={"q": "crm"})
    assert resp.status_code == 429
    assert resp.headers["Retry-After"] == "60"
    assert not github.called
    assert resp.headers["Cache-Control"] == "no-store"


def test_rate_limiter_outage_does_not_block_search(client):
    with respx.mock(assert_all_called=False) as mock:
        mock.post(RPC).mock(side_effect=httpx.ConnectError("db down"))
        mock.get(SEARCH).mock(return_value=httpx.Response(200, json=result(5)))
        assert client.get("/api/search", params={"q": "crm"}).status_code == 200


def test_rate_limit_key_uses_forwarded_ip(client, allow_rate_limit):
    rpc = allow_rate_limit.routes[0]
    allow_rate_limit.get(SEARCH).mock(return_value=httpx.Response(200, json=result(50)))
    client.get(
        "/api/search", params={"q": "crm"}, headers={"x-forwarded-for": "203.0.113.9, 10.0.0.1"}
    )
    assert json.loads(rpc.calls.last.request.content)["p_key"] == "search:ip:203.0.113.9"


def test_github_rate_limit_passes_through_as_429(client, allow_rate_limit):
    allow_rate_limit.get(SEARCH).mock(
        return_value=httpx.Response(
            403,
            json={"message": "API rate limit exceeded"},
            headers={
                "x-ratelimit-remaining": "0",
                "retry-after": "20",
                "x-ratelimit-resource": "search",
            },
        )
    )
    resp = client.get("/api/search", params={"q": "crm"})
    assert resp.status_code == 429
    assert resp.json()["error"]["details"]["retry_after"] == 20
