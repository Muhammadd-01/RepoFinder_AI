import time

import httpx
import pytest
import respx

from repofinder.core.errors import (
    ConfigurationError,
    InvalidRequestError,
    NotFoundError,
    RateLimitedError,
    UpstreamError,
)
from repofinder.integrations.github_client import github_client

API = "https://api.github.com"


async def call(path="/repos/a/b", **kwargs):
    async with github_client() as gh:
        return await gh.request(path, **kwargs)


@respx.mock
async def test_sends_token_version_and_user_agent():
    route = respx.get(f"{API}/repos/a/b").mock(return_value=httpx.Response(200, json={"id": 1}))
    resp = await call()
    assert resp.data == {"id": 1}
    sent = route.calls.last.request.headers
    assert sent["Authorization"] == "Bearer ghp_test"
    assert sent["X-GitHub-Api-Version"] == "2022-11-28"
    assert sent["User-Agent"] == "RepoFinder-AI"


@respx.mock
async def test_etag_304_is_not_modified():
    route = respx.get(f"{API}/repos/a/b").mock(return_value=httpx.Response(304))
    resp = await call(etag='"abc"')
    assert resp.not_modified and resp.etag == '"abc"'
    assert route.calls.last.request.headers["If-None-Match"] == '"abc"'


@respx.mock
async def test_primary_rate_limit_becomes_429_with_retry_after():
    reset = int(time.time()) + 42
    respx.get(f"{API}/search/repositories").mock(
        return_value=httpx.Response(
            403,
            json={"message": "API rate limit exceeded"},
            headers={
                "x-ratelimit-remaining": "0",
                "x-ratelimit-reset": str(reset),
                "x-ratelimit-resource": "search",
            },
        )
    )
    with pytest.raises(RateLimitedError) as err:
        await call("/search/repositories")
    assert 1 <= err.value.details["retry_after"] <= 43
    assert "search rate limit" in err.value.message
    assert err.value.headers["Retry-After"]


@respx.mock
async def test_secondary_rate_limit_uses_retry_after_header():
    respx.get(f"{API}/repos/a/b").mock(
        return_value=httpx.Response(
            403,
            json={"message": "You have exceeded a secondary rate limit"},
            headers={"retry-after": "30"},
        )
    )
    with pytest.raises(RateLimitedError) as err:
        await call()
    assert err.value.details["retry_after"] == 30


@pytest.mark.parametrize(
    "status, error",
    [
        (404, NotFoundError),
        (401, ConfigurationError),
        (422, InvalidRequestError),
        (451, NotFoundError),
        (500, UpstreamError),
    ],
)
@respx.mock
async def test_error_mapping(status, error):
    respx.get(f"{API}/repos/a/b").mock(return_value=httpx.Response(status, json={"message": "x"}))
    with pytest.raises(error):
        await call()


@respx.mock
async def test_retries_once_on_transient_errors():
    route = respx.get(f"{API}/repos/a/b").mock(
        side_effect=[httpx.Response(502), httpx.Response(200, json={"ok": True})]
    )
    assert (await call()).data == {"ok": True}
    assert route.call_count == 2


@respx.mock
async def test_gives_up_after_second_timeout():
    respx.get(f"{API}/repos/a/b").mock(side_effect=httpx.ReadTimeout("slow"))
    with pytest.raises(UpstreamError):
        await call()


@respx.mock
async def test_readme_missing_returns_none_not_error():
    respx.get(f"{API}/repos/a/b/readme").mock(return_value=httpx.Response(404, json={}))
    async with github_client() as gh:
        resp = await gh.get_readme("a/b")
    assert resp.status == 404 and resp.data is None
