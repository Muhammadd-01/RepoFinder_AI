from datetime import UTC, datetime

import httpx
import pytest

from repofinder.core.errors import InvalidRequestError
from repofinder.routes.explore import rising_query
from tests.test_search import RPC, SEARCH, queries, result

USER = "https://api.github.com/users/octo"


def test_rising_query_is_explicit():
    today = datetime(2026, 12, 7, tzinfo=UTC)
    assert rising_query("new", "week", None, today) == "created:>=2026-11-30 stars:>=20"
    assert (
        rising_query("active", "month", "C++", today)
        == 'pushed:>=2026-11-07 stars:>=1000 language:"C++"'
    )
    with pytest.raises(InvalidRequestError):
        rising_query("new", "day", 'x" OR stars:>1', today)


@pytest.fixture
def gh():
    import respx

    with respx.mock(assert_all_called=False) as mock:
        mock.post(RPC).mock(
            return_value=httpx.Response(200, json=[{"allowed": True, "remaining": 9}])
        )
        yield mock


def test_rising_endpoint(client, gh):
    route = gh.get(SEARCH).mock(return_value=httpx.Response(200, json=result(45)))
    resp = client.get("/api/explore/rising", params={"period": "day", "language": "Python"})
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert len(body["items"]) == 20 and body["total_pages"] == 3
    assert queries(route)[0].endswith('language:"Python"')
    assert "s-maxage" in resp.headers["Cache-Control"]


def test_owner_profile(client, gh):
    gh.get(USER).mock(
        return_value=httpx.Response(200, json={"login": "octo", "name": "Octo", "type": "User"})
    )
    route = gh.get(SEARCH).mock(return_value=httpx.Response(200, json=result(3)))
    resp = client.get("/api/owners/octo")
    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["profile"]["name"] == "Octo"
    assert body["repository_count"] == 3 and body["top_stars"] == 15
    assert body["languages"] == [{"name": "Python", "repos": 3}]
    assert queries(route) == ["user:octo"]


def test_owner_rejects_bad_login(client):
    assert client.get("/api/owners/-bad-").status_code == 422
