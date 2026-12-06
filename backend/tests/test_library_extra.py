def test_new_user_routes_require_sign_in(client):
    for method, path in [
        ("get", "/api/saved-searches"),
        ("post", "/api/saved-searches"),
        ("get", "/api/follows"),
        ("post", "/api/collections/00000000-0000-0000-0000-000000000000/share"),
    ]:
        assert getattr(client, method)(path).status_code == 401, path


def test_public_collection_rejects_malformed_slug(client):
    for slug in ["short", "UPPERCASEUPPERCASE", "has-dash-in-slug-x"]:
        assert client.get(f"/api/public/collections/{slug}").status_code == 404
