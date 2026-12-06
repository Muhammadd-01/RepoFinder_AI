import json
import uuid

import httpx
import jwt
import pytest
import respx

from repofinder.core.security import reset_jwks_cache
from tests.auth_helpers import JWKS_URL, SUPABASE_URL, jwks, make_token

REST = f"{SUPABASE_URL}/rest/v1"
USER_ID = "aaaaaaaa-0000-4000-8000-000000000001"

PROFILE = {
    "id": USER_ID,
    "username": None,
    "full_name": "User A",
    "avatar_url": None,
    "created_at": "2026-12-06T00:00:00+00:00",
    "updated_at": "2026-12-06T00:00:00+00:00",
}
SETTINGS = {
    "theme": "dark",
    "preferred_view": "grid",
    "default_sort": "best-match",
    "updated_at": "2026-12-06T00:00:00+00:00",
}


@pytest.fixture(autouse=True)
def _fresh_jwks():
    reset_jwks_cache()
    yield
    reset_jwks_cache()


def auth(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def mock_me_tables(mock: respx.MockRouter):
    profiles = mock.get(f"{REST}/profiles").mock(return_value=httpx.Response(200, json=[PROFILE]))
    settings = mock.get(f"{REST}/user_settings").mock(
        return_value=httpx.Response(200, json=[SETTINGS])
    )
    return profiles, settings


@respx.mock
def test_valid_token_returns_profile_and_forwards_user_token(client):
    respx.get(JWKS_URL).mock(return_value=httpx.Response(200, json=jwks()))
    profiles, _ = mock_me_tables(respx)
    token = make_token(sub=USER_ID)

    resp = client.get("/api/users/me", headers=auth(token))

    assert resp.status_code == 200, resp.text
    body = resp.json()
    assert body["id"] == USER_ID
    assert body["email"] == "user@example.com"
    assert body["profile"]["full_name"] == "User A"
    assert body["settings"]["theme"] == "dark"
    # The database call runs as the user (RLS), not with the secret key.
    sent = profiles.calls.last.request
    assert sent.headers["Authorization"] == f"Bearer {token}"
    assert sent.headers["apikey"] == "sb_publishable_test"
    # User responses must never be cached by the CDN.
    assert resp.headers["Cache-Control"] == "private, no-store"


def test_missing_token_is_401(client):
    resp = client.get("/api/users/me")
    assert resp.status_code == 401
    assert resp.json()["error"]["code"] == "unauthorized"
    assert resp.headers["WWW-Authenticate"] == "Bearer"


@pytest.mark.parametrize("header", ["Basic abc", "Bearer", "Bearer    ", "token"])
def test_malformed_authorization_header_is_401(client, header):
    assert client.get("/api/users/me", headers={"Authorization": header}).status_code == 401


def test_garbage_token_is_401(client):
    assert client.get("/api/users/me", headers=auth("not-a-jwt")).status_code == 401


@respx.mock
@pytest.mark.parametrize(
    "kwargs",
    [
        {"expires_in": -120},  # expired
        {"wrong_key": True},  # forged signature
        {"aud": "something-else"},  # wrong audience
        {"iss": "https://evil.example/auth/v1"},  # another project's token
        {"role": "anon"},  # anon key used as a user token
        {"role": "service_role"},  # never accept a service token as a user
        {"sub": "not-a-uuid"},
    ],
    ids=["expired", "forged", "audience", "issuer", "anon-role", "service-role", "bad-sub"],
)
def test_invalid_tokens_are_401(client, kwargs):
    respx.get(JWKS_URL).mock(return_value=httpx.Response(200, json=jwks()))
    tables = mock_me_tables(respx)
    resp = client.get("/api/users/me", headers=auth(make_token(**kwargs)))
    assert resp.status_code == 401
    assert not tables[0].called, "database must not be queried with an invalid token"


@respx.mock
def test_unknown_key_id_is_401(client):
    respx.get(JWKS_URL).mock(return_value=httpx.Response(200, json=jwks()))
    resp = client.get("/api/users/me", headers=auth(make_token(kid="rotated-away")))
    assert resp.status_code == 401


@respx.mock
def test_jwks_is_cached_between_requests(client):
    route = respx.get(JWKS_URL).mock(return_value=httpx.Response(200, json=jwks()))
    mock_me_tables(respx)
    for _ in range(3):
        assert client.get("/api/users/me", headers=auth(make_token(sub=USER_ID))).status_code == 200
    assert route.call_count == 1


@respx.mock
def test_jwks_unreachable_is_503_not_401(client):
    respx.get(JWKS_URL).mock(side_effect=httpx.ConnectError("down"))
    resp = client.get("/api/users/me", headers=auth(make_token()))
    assert resp.status_code == 503


@respx.mock
def test_legacy_hs256_token_is_checked_with_auth_server(client):
    token = jwt.encode(
        {"sub": USER_ID, "role": "authenticated", "aud": "authenticated", "exp": 9999999999},
        "legacy-secret-for-tests-0123456789abcdef",
        algorithm="HS256",
    )
    user_route = respx.get(f"{SUPABASE_URL}/auth/v1/user").mock(
        return_value=httpx.Response(
            200, json={"id": USER_ID, "email": "a@example.com", "role": "authenticated"}
        )
    )
    mock_me_tables(respx)
    resp = client.get("/api/users/me", headers=auth(token))
    assert resp.status_code == 200
    assert user_route.calls.last.request.headers["Authorization"] == f"Bearer {token}"


@respx.mock
def test_legacy_hs256_token_rejected_by_auth_server_is_401(client):
    token = jwt.encode({"sub": USER_ID, "role": "authenticated"}, "x" * 32, algorithm="HS256")
    respx.get(f"{SUPABASE_URL}/auth/v1/user").mock(return_value=httpx.Response(401))
    assert client.get("/api/users/me", headers=auth(token)).status_code == 401


@respx.mock
def test_update_settings_sends_only_given_fields_scoped_to_user(client):
    respx.get(JWKS_URL).mock(return_value=httpx.Response(200, json=jwks()))
    route = respx.patch(f"{REST}/user_settings").mock(
        return_value=httpx.Response(200, json=[{**SETTINGS, "theme": "light"}])
    )
    resp = client.patch(
        "/api/users/me/settings", json={"theme": "light"}, headers=auth(make_token(sub=USER_ID))
    )
    assert resp.status_code == 200
    assert resp.json()["theme"] == "light"
    request = route.calls.last.request
    assert json.loads(request.content) == {"theme": "light"}
    assert f"user_id=eq.{USER_ID}" in str(request.url)


@respx.mock
@pytest.mark.parametrize(
    "body",
    [{"theme": "neon"}, {"default_sort": "random"}, {"user_id": str(uuid.uuid4())}, {}],
    ids=["bad-theme", "bad-sort", "user-id-not-accepted", "empty"],
)
def test_update_settings_rejects_invalid_bodies(client, body):
    respx.get(JWKS_URL).mock(return_value=httpx.Response(200, json=jwks()))
    route = respx.patch(f"{REST}/user_settings")
    resp = client.patch("/api/users/me/settings", json=body, headers=auth(make_token(sub=USER_ID)))
    assert resp.status_code == 422
    assert not route.called


@respx.mock
def test_update_profile_taken_username_is_friendly_error(client):
    respx.get(JWKS_URL).mock(return_value=httpx.Response(200, json=jwks()))
    respx.patch(f"{REST}/profiles").mock(
        return_value=httpx.Response(
            409, json={"code": "23505", "message": "duplicate key", "details": None, "hint": None}
        )
    )
    resp = client.patch(
        "/api/users/me/profile",
        json={"username": "taken_name"},
        headers=auth(make_token(sub=USER_ID)),
    )
    assert resp.status_code == 422
    assert resp.json()["error"]["message"] == "That username is already taken."
    assert "duplicate key" not in resp.text


@respx.mock
def test_rls_denial_maps_to_403_without_sql_details(client):
    respx.get(JWKS_URL).mock(return_value=httpx.Response(200, json=jwks()))
    respx.get(f"{REST}/profiles").mock(
        return_value=httpx.Response(
            403,
            json={
                "code": "42501",
                "message": "permission denied for table profiles",
                "details": None,
                "hint": None,
            },
        )
    )
    resp = client.get("/api/users/me", headers=auth(make_token(sub=USER_ID)))
    assert resp.status_code == 403
    assert "permission denied for table" not in resp.text


def test_public_endpoint_without_token_is_not_marked_private(client):
    with respx.mock:
        respx.get("https://api.github.com/rate_limit").mock(return_value=httpx.Response(401))
        respx.get(f"{SUPABASE_URL}/auth/v1/health").mock(return_value=httpx.Response(200))
        resp = client.get("/api/health")
    assert resp.headers["Cache-Control"] == "no-store"
