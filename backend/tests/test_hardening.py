"""Sign-up without emails, private-repository guard and quiet error messages."""

import json

import httpx
import pytest
import respx
from pydantic import ValidationError

from repofinder.core.config import get_settings
from repofinder.schemas.library import FollowCreate

ADMIN = "https://example.supabase.co/auth/v1/admin/users"
LIMIT = "https://example.supabase.co/rest/v1/rpc/check_rate_limit"
GOOD = {"email": "new@example.com", "password": "correct-horse-1", "full_name": " Ada "}


def allow(allowed=True):
    respx.post(LIMIT).mock(return_value=httpx.Response(200, json=[{"allowed": allowed}]))


@respx.mock
def test_signup_creates_a_confirmed_account(client):
    allow()
    route = respx.post(ADMIN).mock(return_value=httpx.Response(200, json={"id": "x"}))
    resp = client.post("/api/auth/signup", json=GOOD)
    assert resp.status_code == 201
    assert resp.json() == {"created": True}
    sent = json.loads(route.calls.last.request.content)
    assert sent["email_confirm"] is True
    assert sent["user_metadata"] == {"full_name": "Ada"}


@respx.mock
def test_signup_reports_an_existing_account(client):
    allow()
    respx.post(ADMIN).mock(return_value=httpx.Response(422, json={"error_code": "email_exists"}))
    resp = client.post("/api/auth/signup", json=GOOD)
    assert resp.status_code == 409


@respx.mock
def test_signup_hides_unexpected_failures(client):
    allow()
    respx.post(ADMIN).mock(return_value=httpx.Response(500, json={"msg": "pq: secret detail"}))
    resp = client.post("/api/auth/signup", json=GOOD)
    assert resp.status_code == 502
    assert "pq:" not in resp.text


@pytest.mark.parametrize(
    "change",
    [
        {"password": "short1"},
        {"password": "onlyletters"},
        {"password": "1234567890"},
        {"email": "nope"},
        {"role": "service_role"},
        {"email_confirm": True},
    ],
)
def test_signup_rejects_bad_input_without_echoing_it(client, change):
    resp = client.post("/api/auth/signup", json={**GOOD, **change})
    assert resp.status_code == 422
    assert resp.json()["error"]["details"] is None


@respx.mock
def test_signup_is_rate_limited(client):
    allow(False)
    assert client.post("/api/auth/signup", json=GOOD).status_code == 429


@respx.mock
def test_signup_refuses_when_the_limiter_is_down(client):
    respx.post(LIMIT).mock(side_effect=httpx.ConnectError("down"))
    resp = client.post("/api/auth/signup", json=GOOD)
    assert resp.status_code == 503
    assert "limiter" not in resp.text.lower()


def test_signup_is_closed_when_email_codes_are_on(client, monkeypatch):
    monkeypatch.setenv("VITE_EMAIL_CODES", "true")
    get_settings.cache_clear()
    assert client.post("/api/auth/signup", json=GOOD).status_code == 404


@respx.mock
@pytest.mark.parametrize("flags", [{"private": True}, {"visibility": "internal"}])
def test_private_repositories_look_missing(client, flags):
    allow()
    respx.get("https://api.github.com/repos/me/secret").mock(
        return_value=httpx.Response(200, json={"full_name": "me/secret", **flags})
    )
    resp = client.get("/api/repositories/me/secret/structure")
    assert resp.status_code == 404
    assert "me/secret" not in resp.text


@pytest.mark.parametrize("name", ["owner/..", "owner/.", "owner/...", "../x", "a/b/c"])
def test_path_tricks_are_not_repository_names(name):
    with pytest.raises(ValidationError):
        FollowCreate(repository_full_name=name)


@pytest.mark.parametrize("name", ["owner/.github", "vercel/next.js", "a/_x", "o/r"])
def test_real_repository_names_still_pass(name):
    assert FollowCreate(repository_full_name=name)
