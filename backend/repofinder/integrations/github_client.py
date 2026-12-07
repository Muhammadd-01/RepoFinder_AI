"""GitHub REST API client.

* Uses the server-only token; it never reaches the browser.
* Reads rate-limit headers on every response and turns exhaustion into a 429
  with Retry-After, so the UI can show a countdown.
* Supports ETags: a 304 Not Modified reply is free under GitHub's rate limit.
* Retries once on transient failures (timeouts, 502/503/504) for GET requests.
"""

import logging
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from typing import Any

import httpx

from repofinder.core.config import get_settings
from repofinder.core.errors import (
    ConfigurationError,
    InvalidRequestError,
    NotFoundError,
    RateLimitedError,
    UpstreamError,
)

logger = logging.getLogger(__name__)

API_VERSION = "2022-11-28"
USER_AGENT = "RepoFinder-AI"
_TIMEOUT = httpx.Timeout(10.0, connect=5.0)
_RETRY_STATUSES = {502, 503, 504}


@dataclass(frozen=True)
class RateLimit:
    resource: str | None
    limit: int | None
    remaining: int | None
    reset: int | None  # unix seconds

    @classmethod
    def from_headers(cls, headers: httpx.Headers) -> "RateLimit":
        def _int(name: str) -> int | None:
            value = headers.get(name)
            return int(value) if value and value.isdigit() else None

        return cls(
            resource=headers.get("x-ratelimit-resource"),
            limit=_int("x-ratelimit-limit"),
            remaining=_int("x-ratelimit-remaining"),
            reset=_int("x-ratelimit-reset"),
        )


@dataclass
class GitHubResponse:
    status: int
    data: Any
    etag: str | None
    rate_limit: RateLimit
    headers: httpx.Headers = field(repr=False)

    @property
    def not_modified(self) -> bool:
        return self.status == 304


def _retry_after_seconds(resp: httpx.Response, rate: RateLimit) -> int:
    header = resp.headers.get("retry-after")
    if header and header.isdigit():
        return max(1, int(header))
    if rate.reset:
        return max(1, rate.reset - int(time.time()))
    return 60


def _github_message(resp: httpx.Response) -> str:
    try:
        return str(resp.json().get("message", ""))
    except ValueError:
        return ""


def _raise_for_error(resp: httpx.Response, rate: RateLimit) -> None:
    status = resp.status_code
    message = _github_message(resp)

    if status in (403, 429):
        lowered = message.lower()
        if rate.remaining == 0 or "rate limit" in lowered or "retry-after" in resp.headers:
            retry_after = _retry_after_seconds(resp, rate)
            kind = "search" if rate.resource == "search" else "GitHub"
            raise RateLimitedError(
                f"The {kind} rate limit has been reached. Try again in {retry_after} seconds.",
                details={"retry_after": retry_after, "resource": rate.resource},
                headers={"Retry-After": str(retry_after)},
            )
        if "abuse" in lowered:
            raise RateLimitedError(
                "GitHub is temporarily limiting requests. Try again in a minute.",
                details={"retry_after": 60},
                headers={"Retry-After": "60"},
            )
        raise NotFoundError("GitHub does not allow access to that resource.")
    if status == 401:
        logger.error("GitHub rejected the server token (401)")
        raise ConfigurationError("The server's GitHub token is invalid or expired.")
    if status == 404:
        raise NotFoundError("Not found on GitHub.")
    if status == 451:
        raise NotFoundError("This repository is unavailable for legal reasons.")
    if status == 409:
        raise NotFoundError("This repository is empty.")
    if status == 422:
        raise InvalidRequestError(
            "GitHub could not process this search. Try fewer or simpler terms.",
        )
    raise UpstreamError("GitHub is having a problem. Try again shortly.")


def _is_private(repo: dict) -> bool:
    return bool(repo.get("private")) or repo.get("visibility") not in (None, "public")


class GitHubClient:
    def __init__(self, http: httpx.AsyncClient):
        self._http = http

    async def request(
        self,
        path: str,
        *,
        params: dict[str, Any] | None = None,
        etag: str | None = None,
        accept: str = "application/vnd.github+json",
        allow_statuses: tuple[int, ...] = (),
    ) -> GitHubResponse:
        headers = {"Accept": accept}
        if etag:
            headers["If-None-Match"] = etag

        resp: httpx.Response | None = None
        for attempt in range(2):
            try:
                resp = await self._http.get(path, params=params, headers=headers)
            except httpx.TimeoutException as exc:
                if attempt == 0:
                    continue
                raise UpstreamError("GitHub took too long to respond. Try again.") from exc
            except httpx.HTTPError as exc:
                if attempt == 0:
                    continue
                raise UpstreamError("Could not reach GitHub. Try again shortly.") from exc
            if resp.status_code in _RETRY_STATUSES and attempt == 0:
                continue
            break
        assert resp is not None

        rate = RateLimit.from_headers(resp.headers)
        if rate.remaining is not None and rate.limit and rate.remaining < max(5, rate.limit // 10):
            logger.warning(
                "GitHub %s quota low: %s/%s left", rate.resource, rate.remaining, rate.limit
            )

        if resp.status_code == 304:
            return GitHubResponse(304, None, etag, rate, resp.headers)
        if resp.status_code >= 400 and resp.status_code not in allow_statuses:
            _raise_for_error(resp, rate)

        if resp.status_code in allow_statuses or resp.status_code == 204:
            data: Any = None
        elif accept.endswith(("raw", "raw+json")) or "text" in resp.headers.get("content-type", ""):
            data = resp.text
        else:
            try:
                data = resp.json()
            except ValueError as exc:
                raise UpstreamError("GitHub sent an unreadable response.") from exc
        return GitHubResponse(resp.status_code, data, resp.headers.get("etag"), rate, resp.headers)

    # -- Endpoints ---------------------------------------------------------

    async def search_repositories(
        self, q: str, *, sort: str | None, order: str, per_page: int, page: int
    ) -> GitHubResponse:
        params: dict[str, Any] = {"q": q, "per_page": per_page, "page": page}
        if sort:
            params["sort"] = sort
            params["order"] = order
        resp = await self.request("/search/repositories", params=params)
        if isinstance(resp.data, dict) and resp.data.get("items"):
            resp.data["items"] = [r for r in resp.data["items"] if not _is_private(r)]
        return resp

    async def search_issues(
        self, q: str, *, sort: str | None, order: str, per_page: int, page: int
    ) -> GitHubResponse:
        params: dict[str, Any] = {"q": q, "per_page": per_page, "page": page}
        if sort:
            params["sort"] = sort
            params["order"] = order
        return await self.request("/search/issues", params=params)

    async def get_repository(self, full_name: str, etag: str | None = None) -> GitHubResponse:
        resp = await self.request(f"/repos/{full_name}", etag=etag)
        # Every repository page starts here. Even if the server's token could read
        # private repositories, visitors must never see one.
        if isinstance(resp.data, dict) and _is_private(resp.data):
            raise NotFoundError("Not found on GitHub.")
        return resp

    async def get_readme(self, full_name: str, etag: str | None = None) -> GitHubResponse:
        return await self.request(
            f"/repos/{full_name}/readme",
            etag=etag,
            accept="application/vnd.github.raw",
            allow_statuses=(404,),
        )

    async def get_languages(self, full_name: str, etag: str | None = None) -> GitHubResponse:
        return await self.request(f"/repos/{full_name}/languages", etag=etag)

    async def get_user(self, login: str, etag: str | None = None) -> GitHubResponse:
        return await self.request(f"/users/{login}", etag=etag)

    async def get_tree(self, full_name: str, ref: str) -> GitHubResponse:
        return await self.request(
            f"/repos/{full_name}/git/trees/{ref}",
            params={"recursive": "1"},
            allow_statuses=(404, 409),
        )

    async def get_file(self, full_name: str, path: str, ref: str | None = None) -> GitHubResponse:
        return await self.request(
            f"/repos/{full_name}/contents/{path}",
            params={"ref": ref} if ref else None,
            accept="application/vnd.github.raw",
            allow_statuses=(404,),
        )

    async def list_commits(
        self, full_name: str, *, per_page: int = 10, since: str | None = None
    ) -> GitHubResponse:
        params: dict[str, Any] = {"per_page": per_page}
        if since:
            params["since"] = since
        return await self.request(
            f"/repos/{full_name}/commits", params=params, allow_statuses=(409,)
        )

    async def get_rate_limit(self) -> GitHubResponse:
        return await self.request("/rate_limit")


@asynccontextmanager
async def github_client() -> AsyncIterator[GitHubClient]:
    settings = get_settings()
    if not settings.github_token:
        raise ConfigurationError("GitHub is not configured on the server.")
    async with httpx.AsyncClient(
        base_url=settings.github_api_url,
        timeout=_TIMEOUT,
        headers={
            "Authorization": f"Bearer {settings.github_token}",
            "X-GitHub-Api-Version": API_VERSION,
            "User-Agent": USER_AGENT,
        },
        follow_redirects=True,
    ) as http:
        yield GitHubClient(http)
