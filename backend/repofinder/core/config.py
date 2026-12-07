"""Application settings, loaded from environment variables.

Locally, values come from the project-root .env.local (then .env). On Vercel they
come from the project's environment variables. Missing values do not crash the
app at import time: /api/health reports them, and features that need them fail
with a clear configuration error.
"""

from functools import lru_cache
from pathlib import Path

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(PROJECT_ROOT / ".env", PROJECT_ROOT / ".env.local"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # Supabase (new key names first; legacy anon/service_role names accepted)
    supabase_url: str = ""
    supabase_publishable_key: str = Field(default="", validation_alias="SUPABASE_PUBLISHABLE_KEY")
    supabase_anon_key: str = Field(default="", validation_alias="SUPABASE_ANON_KEY")
    supabase_secret_key: str = Field(default="", validation_alias="SUPABASE_SECRET_KEY")
    supabase_service_role_key: str = Field(default="", validation_alias="SUPABASE_SERVICE_ROLE_KEY")

    # GitHub
    github_token: str = ""
    github_api_url: str = "https://api.github.com"

    # Rate limits (requests per minute)
    rate_limit_search_per_minute: int = Field(default=20, ge=1, le=1000)
    rate_limit_default_per_minute: int = Field(default=120, ge=1, le=10000)

    # Optional LLM
    llm_base_url: str = ""
    llm_model: str = ""
    llm_api_key: str = ""

    # Same flag the browser build uses: on = sign-up and password reset send emailed codes.
    email_codes: bool = Field(default=False, validation_alias="VITE_EMAIL_CODES")
    # Interactive API docs at /api/docs. Keep off in production.
    api_docs: bool = False

    log_level: str = "INFO"

    @field_validator("email_codes", "api_docs", mode="before")
    @classmethod
    def _blank_is_off(cls, value: object) -> object:
        return False if value == "" else value

    @field_validator("supabase_url", "github_api_url", "llm_base_url")
    @classmethod
    def _strip_trailing_slash(cls, value: str) -> str:
        return value.strip().rstrip("/")

    @property
    def supabase_public_key(self) -> str:
        return self.supabase_publishable_key or self.supabase_anon_key

    @property
    def supabase_server_key(self) -> str:
        return self.supabase_secret_key or self.supabase_service_role_key

    @property
    def llm_enabled(self) -> bool:
        return bool(self.llm_base_url and self.llm_model)

    def missing_required(self) -> list[str]:
        """Names of required settings that are not configured."""
        missing = []
        if not self.supabase_url:
            missing.append("SUPABASE_URL")
        if not self.supabase_public_key:
            missing.append("SUPABASE_PUBLISHABLE_KEY")
        if not self.supabase_server_key:
            missing.append("SUPABASE_SECRET_KEY")
        if not self.github_token:
            missing.append("GITHUB_TOKEN")
        return missing


@lru_cache
def get_settings() -> Settings:
    return Settings()
