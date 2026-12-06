"""Builds real ES256-signed tokens and a matching JWKS for tests."""

import json
import time
import uuid

import jwt
from cryptography.hazmat.primitives.asymmetric import ec

SUPABASE_URL = "https://example.supabase.co"
ISSUER = f"{SUPABASE_URL}/auth/v1"
JWKS_URL = f"{ISSUER}/.well-known/jwks.json"
KID = "test-key-1"

_private_key = ec.generate_private_key(ec.SECP256R1())
_other_key = ec.generate_private_key(ec.SECP256R1())


def jwks() -> dict:
    public = json.loads(jwt.algorithms.ECAlgorithm.to_jwk(_private_key.public_key()))
    public.update({"kid": KID, "alg": "ES256", "use": "sig"})
    return {"keys": [public]}


def make_token(
    *,
    sub: str | None = None,
    role: str = "authenticated",
    aud: str = "authenticated",
    iss: str = ISSUER,
    expires_in: int = 3600,
    kid: str = KID,
    wrong_key: bool = False,
    email: str = "user@example.com",
) -> str:
    now = int(time.time())
    claims = {
        "sub": sub or str(uuid.uuid4()),
        "role": role,
        "aud": aud,
        "iss": iss,
        "email": email,
        "iat": now,
        "exp": now + expires_in,
    }
    key = _other_key if wrong_key else _private_key
    return jwt.encode(claims, key, algorithm="ES256", headers={"kid": kid})
