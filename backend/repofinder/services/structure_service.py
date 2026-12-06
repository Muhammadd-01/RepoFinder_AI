"""Explains a repository's layout from its git tree. Folder descriptions are
generic conventions and are labelled as such ("usually holds...")."""

import re

FOLDER_HINTS = {
    "src": "source code",
    "app": "application code",
    "api": "API / backend endpoints",
    "backend": "backend (server) code",
    "server": "server code",
    "frontend": "frontend (UI) code",
    "client": "client (UI) code",
    "web": "web front end",
    "public": "static files served as-is",
    "static": "static assets",
    "assets": "images, fonts and other assets",
    "docs": "documentation",
    "doc": "documentation",
    "test": "automated tests",
    "tests": "automated tests",
    "__tests__": "automated tests",
    "spec": "automated tests",
    "e2e": "end-to-end tests",
    "scripts": "helper scripts",
    "bin": "executables / CLI entry points",
    "cmd": "Go command entry points",
    "pkg": "Go packages",
    "internal": "internal packages",
    "lib": "library code",
    "components": "UI components",
    "pages": "page components / routes",
    "routes": "route definitions",
    "models": "data models",
    "controllers": "request handlers",
    "views": "templates / views",
    "templates": "templates",
    "migrations": "database migrations",
    "database": "database schema, seeds, migrations",
    "db": "database files",
    "config": "configuration",
    "examples": "usage examples",
    "example": "usage examples",
    "samples": "samples",
    ".github": "GitHub settings, CI workflows, issue templates",
    "resources": "resources (views, assets)",
    "android": "Android app project",
    "ios": "iOS app project",
    "notebooks": "Jupyter notebooks",
    "data": "datasets / data files",
    "models_weights": "model weights",
    "k8s": "Kubernetes manifests",
    "deploy": "deployment files",
    "infra": "infrastructure as code",
    "supabase": "Supabase config and migrations",
    "prisma": "Prisma schema",
    "styles": "stylesheets",
    "hooks": "React hooks or git hooks",
    "utils": "utility code",
}

ENTRY_POINTS = re.compile(
    r"^(main\.py|app\.py|manage\.py|server\.(js|ts)|index\.(js|ts)|main\.go|artisan|"
    r"src/(main|index|app)\.(js|jsx|ts|tsx|py|rs)|src/main\.rs|lib/main\.dart|cmd/[^/]+/main\.go|"
    r"app/main\.py|api/index\.(py|js|ts)|src/App\.(jsx|tsx))$"
)
CONFIG_FILES = re.compile(
    r"^(package\.json|tsconfig\.json|vite\.config\.\w+|next\.config\.\w+|webpack\.config\.\w+|"
    r"pyproject\.toml|requirements\.txt|setup\.(py|cfg)|composer\.json|Cargo\.toml|go\.mod|pubspec\.yaml|"
    r"Gemfile|pom\.xml|build\.gradle(\.kts)?|Dockerfile|docker-compose\.ya?ml|compose\.ya?ml|\.env\.example|"
    r"\.env\.sample|Makefile|vercel\.json|netlify\.toml|tailwind\.config\.\w+|\.eslintrc.*|eslint\.config\.\w+)$"
)
DOC_FILES = re.compile(
    r"^(readme|contributing|license|licence|changelog|code_of_conduct|security)(\.\w+)?$", re.I
)


def explain_structure(tree: list[dict], truncated: bool) -> dict:
    paths = [e["path"] for e in tree]
    top_dirs = sorted({p.split("/")[0] for p in paths if "/" in p})
    top_files = sorted(e["path"] for e in tree if "/" not in e["path"] and e.get("type") == "blob")

    folders = []
    for d in top_dirs:
        count = sum(1 for p in paths if p.startswith(d + "/"))
        hint = FOLDER_HINTS.get(d.lower())
        folders.append(
            {"path": d, "files": count, "description": f"Usually holds {hint}." if hint else None}
        )

    has_front = any(d.lower() in ("frontend", "client", "web") for d in top_dirs)
    has_back = any(d.lower() in ("backend", "server", "api") for d in top_dirs)
    layout = None
    if has_front and has_back:
        layout = "Separate frontend and backend folders."
    elif any(d.lower() in ("packages", "apps") for d in top_dirs):
        layout = "Monorepo layout (packages/ or apps/ folder)."

    return {
        "folders": folders[:40],
        "entry_points": [p for p in paths if ENTRY_POINTS.match(p)][:10],
        "config_files": [f for f in top_files if CONFIG_FILES.match(f)],
        "docs": [f for f in top_files if DOC_FILES.match(f)],
        "top_level_files": top_files[:60],
        "layout": layout,
        "total_files": sum(1 for e in tree if e.get("type") == "blob"),
        "truncated": truncated,
    }
