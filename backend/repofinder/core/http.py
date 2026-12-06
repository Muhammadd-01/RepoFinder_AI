"""HTTP middleware shared by all routes."""

from fastapi import FastAPI, Request


def register_cache_safety(app: FastAPI) -> None:
    """Responses to authenticated requests must never be stored by the CDN.

    Public endpoints set their own `Cache-Control: public, s-maxage=...`; any
    request carrying a user token gets `private, no-store` regardless.
    """

    @app.middleware("http")
    async def _no_shared_cache_for_users(request: Request, call_next):
        response = await call_next(request)
        if "authorization" in request.headers:
            response.headers["Cache-Control"] = "private, no-store"
            response.headers["Vary"] = "Authorization"
        elif "cache-control" not in response.headers:
            response.headers["Cache-Control"] = "no-store"
        return response
