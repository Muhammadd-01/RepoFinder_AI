import pytest
from fastapi.testclient import TestClient

from repofinder.core.config import get_settings
from repofinder.main import create_app

TEST_ENV = {
    "SUPABASE_URL": "https://example.supabase.co",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_test",
    "SUPABASE_SECRET_KEY": "sb_secret_test",
    "GITHUB_TOKEN": "ghp_test",
    "LLM_BASE_URL": "",
    "LLM_MODEL": "",
    "VITE_EMAIL_CODES": "",
    "API_DOCS": "",
}


@pytest.fixture(autouse=True)
def test_env(monkeypatch):
    # Environment variables take precedence over .env.local, so tests never use real keys.
    for key, value in TEST_ENV.items():
        monkeypatch.setenv(key, value)
    get_settings.cache_clear()
    yield
    get_settings.cache_clear()


@pytest.fixture
def client():
    return TestClient(create_app())
