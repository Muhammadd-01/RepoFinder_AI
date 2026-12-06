"""Vercel entrypoint. The real application lives in backend/repofinder."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))

from repofinder.main import app  # noqa: E402

__all__ = ["app"]
