"""Sign-up without emails.

While VITE_EMAIL_CODES is off the site sends no emails, so accounts are created
here, already confirmed. With it on, the browser signs up through Supabase
directly and this endpoint is closed.
"""

import logging

import httpx
from fastapi import APIRouter, Request
from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator

from repofinder.core.config import get_settings
from repofinder.core.errors import (
    ConfigurationError,
    ConflictError,
    InvalidRequestError,
    NotFoundError,
    UpstreamError,
)
from repofinder.core.rate_limit import enforce_rate_limit

router = APIRouter(prefix="/auth", tags=["auth"])
logger = logging.getLogger(__name__)

SIGNUPS_PER_HOUR = 10  # per IP address


class SignUp(BaseModel):
    model_config = ConfigDict(extra="forbid")

    email: str = Field(max_length=254, pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$")
    password: SecretStr = Field(min_length=8, max_length=72)
    full_name: str | None = Field(default=None, max_length=100)

    @field_validator("password")
    @classmethod
    def _strong_enough(cls, value: SecretStr) -> SecretStr:
        raw = value.get_secret_value()
        # bcrypt reads at most 72 bytes
        if len(raw.encode()) > 72 or not (
            any(c.isalpha() for c in raw) and any(c.isdigit() for c in raw)
        ):
            raise ValueError("Use letters and numbers, up to 72 bytes")
        return value


@router.post("/signup", status_code=201)
async def sign_up(body: SignUp, request: Request):
    settings = get_settings()
    if settings.email_codes:
        raise NotFoundError("Not found.")
    key = settings.supabase_server_key
    if not settings.supabase_url or not key:
        raise ConfigurationError("Supabase is not configured on the server.")
    await enforce_rate_limit(request, "signup", SIGNUPS_PER_HOUR, 3600, fail_open=False)

    name = (body.full_name or "").strip()
    try:
        async with httpx.AsyncClient(timeout=httpx.Timeout(10.0)) as client:
            resp = await client.post(
                f"{settings.supabase_url}/auth/v1/admin/users",
                headers={"apikey": key, "Authorization": f"Bearer {key}"},
                json={
                    "email": body.email,
                    "password": body.password.get_secret_value(),
                    "email_confirm": True,
                    "user_metadata": {"full_name": name} if name else {},
                },
            )
    except httpx.HTTPError as exc:
        raise UpstreamError("We couldn't create your account. Try again shortly.") from exc

    if resp.is_success:
        return {"created": True}
    try:
        code = resp.json().get("error_code")
    except ValueError:
        code = None
    if code in ("email_exists", "user_already_exists"):
        raise ConflictError("An account with this email already exists. Sign in instead.")
    if code == "weak_password":
        raise InvalidRequestError("Choose a stronger password.")
    if code in ("validation_failed", "email_address_invalid"):
        raise InvalidRequestError("Enter a valid email address.")
    logger.error("Sign-up failed: %s %s", resp.status_code, code)
    raise UpstreamError("We couldn't create your account. Try again shortly.")
