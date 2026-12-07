import httpx
import respx

from repofinder.core.config import get_settings


@respx.mock
def test_health_ok(client):
    respx.get("https://api.github.com/rate_limit").mock(
        return_value=httpx.Response(
            200,
            json={
                "resources": {
                    "core": {"limit": 5000, "remaining": 4999, "reset": 1},
                    "search": {"limit": 30, "remaining": 30, "reset": 1},
                }
            },
        )
    )
    respx.get("https://example.supabase.co/auth/v1/health").mock(
        return_value=httpx.Response(200, json={})
    )
    resp = client.get("/api/health")
    assert resp.status_code == 200
    # public endpoint: a verdict and nothing else
    assert resp.json() == {"status": "ok"}


@respx.mock
def test_health_degraded_when_github_rejects_token(client):
    respx.get("https://api.github.com/rate_limit").mock(return_value=httpx.Response(401))
    respx.get("https://example.supabase.co/auth/v1/health").mock(
        return_value=httpx.Response(200, json={})
    )
    assert client.get("/api/health").json() == {"status": "degraded"}


def test_health_does_not_name_missing_settings(client, monkeypatch):
    monkeypatch.setenv("GITHUB_TOKEN", "")
    get_settings.cache_clear()
    assert client.get("/api/health").json() == {"status": "degraded"}


def test_api_docs_are_off_by_default(client):
    assert client.get("/api/docs").status_code == 404
    assert client.get("/api/openapi.json").status_code == 404


def test_unknown_route_returns_json_error(client):
    resp = client.get("/api/does-not-exist")
    assert resp.status_code == 404
    assert resp.json()["error"]["code"] == "not_found"
