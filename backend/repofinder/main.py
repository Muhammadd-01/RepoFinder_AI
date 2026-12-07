"""FastAPI application factory. Exported as `app` for Vercel (see api/index.py)."""

from fastapi import FastAPI

from repofinder.core.config import get_settings
from repofinder.core.errors import register_error_handlers
from repofinder.core.http import register_cache_safety
from repofinder.core.logging import configure_logging
from repofinder.routes import (
    auth,
    contribute,
    explore,
    library,
    library_extra,
    meta,
    repositories,
    search,
    users,
)

API_PREFIX = "/api"


def create_app() -> FastAPI:
    settings = get_settings()
    configure_logging(settings.log_level)

    app = FastAPI(
        title="RepoFinder AI API",
        version="0.1.0",
        docs_url=f"{API_PREFIX}/docs" if settings.api_docs else None,
        openapi_url=f"{API_PREFIX}/openapi.json" if settings.api_docs else None,
        redoc_url=None,
    )
    register_error_handlers(app)
    register_cache_safety(app)
    app.include_router(meta.router, prefix=API_PREFIX)
    app.include_router(auth.router, prefix=API_PREFIX)
    app.include_router(users.router, prefix=API_PREFIX)
    app.include_router(search.router, prefix=API_PREFIX)
    app.include_router(repositories.router, prefix=API_PREFIX)
    app.include_router(library.router, prefix=API_PREFIX)
    app.include_router(explore.router, prefix=API_PREFIX)
    app.include_router(library_extra.router, prefix=API_PREFIX)
    app.include_router(contribute.router, prefix=API_PREFIX)
    return app


app = create_app()
