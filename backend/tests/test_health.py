import httpx
import respx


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
    body = resp.json()
    assert body["status"] == "ok"
    assert body["missing_config"] == []
    assert body["github"]["rate_limit"]["search"]["limit"] == 30
    # never leak secrets
    assert "ghp_test" not in resp.text and "sb_secret_test" not in resp.text


@respx.mock
def test_health_degraded_when_github_rejects_token(client):
    respx.get("https://api.github.com/rate_limit").mock(return_value=httpx.Response(401))
    respx.get("https://example.supabase.co/auth/v1/health").mock(
        return_value=httpx.Response(200, json={})
    )
    body = client.get("/api/health").json()
    assert body["status"] == "degraded"
    assert "401" in body["github"]["reason"]


def test_unknown_route_returns_json_error(client):
    resp = client.get("/api/does-not-exist")
    assert resp.status_code == 404
    assert resp.json()["error"]["code"] == "not_found"
