"""Detects technologies from files that actually exist in the repository.

Every detection carries its evidence (a file path or a dependency name).
Dependencies with no known mapping are still listed as libraries, never guessed.
"""

import json
import re
import tomllib

# File or path pattern -> (name, category)
FILE_SIGNATURES: list[tuple[re.Pattern, str, str]] = [
    (re.compile(r"(^|/)Dockerfile$"), "Docker", "tool"),
    (re.compile(r"(^|/)(docker-)?compose\.ya?ml$"), "Docker Compose", "tool"),
    (re.compile(r"^\.github/workflows/.+\.ya?ml$"), "GitHub Actions", "tool"),
    (re.compile(r"(^|/)vite\.config\.(js|ts|mjs|cjs)$"), "Vite", "tool"),
    (re.compile(r"(^|/)next\.config\.(js|ts|mjs)$"), "Next.js", "framework"),
    (re.compile(r"(^|/)nuxt\.config\.(js|ts)$"), "Nuxt", "framework"),
    (re.compile(r"(^|/)angular\.json$"), "Angular", "framework"),
    (re.compile(r"(^|/)svelte\.config\.(js|ts)$"), "Svelte", "framework"),
    (re.compile(r"(^|/)tailwind\.config\.(js|ts|cjs|mjs)$"), "Tailwind CSS", "library"),
    (re.compile(r"^artisan$"), "Laravel", "framework"),
    (re.compile(r"(^|/)manage\.py$"), "Django", "framework"),
    (re.compile(r"(^|/)pubspec\.yaml$"), "Flutter / Dart", "framework"),
    (re.compile(r"(^|/)Cargo\.toml$"), "Cargo", "tool"),
    (re.compile(r"(^|/)go\.mod$"), "Go modules", "tool"),
    (re.compile(r"(^|/)pom\.xml$"), "Maven", "tool"),
    (re.compile(r"(^|/)build\.gradle(\.kts)?$"), "Gradle", "tool"),
    (re.compile(r"(^|/)Gemfile$"), "Bundler", "tool"),
    (re.compile(r"(^|/)composer\.json$"), "Composer", "tool"),
    (re.compile(r"(^|/)package\.json$"), "npm", "tool"),
    (re.compile(r"(^|/)tsconfig\.json$"), "TypeScript", "tool"),
    (
        re.compile(r"(^|/)(requirements[^/]*\.txt|pyproject\.toml|setup\.py|Pipfile)$"),
        "pip / Python packaging",
        "tool",
    ),
    (re.compile(r"(^|/)vercel\.json$"), "Vercel", "tool"),
    (re.compile(r"(^|/)netlify\.toml$"), "Netlify", "tool"),
    (re.compile(r"(^|/)CMakeLists\.txt$"), "CMake", "tool"),
    (re.compile(r"(^|/)Makefile$"), "Make", "tool"),
    (re.compile(r"\.tf$"), "Terraform", "tool"),
    (re.compile(r"(^|/)\.eslintrc|(^|/)eslint\.config\.(js|mjs)$"), "ESLint", "tool"),
    (re.compile(r"(^|/)jest\.config\."), "Jest", "tool"),
    (re.compile(r"(^|/)(pytest\.ini|conftest\.py)$"), "pytest", "tool"),
    (re.compile(r"(^|/)\.csproj$|\.csproj$"), ".NET", "framework"),
    (re.compile(r"(^|/)android/app/build\.gradle"), "Android", "framework"),
    (re.compile(r"(^|/)ios/.+\.xcodeproj"), "iOS (Xcode)", "framework"),
    (re.compile(r"(^|/)prisma/schema\.prisma$"), "Prisma", "library"),
]

# Known dependency name -> (display name, category)
KNOWN_DEPENDENCIES: dict[str, tuple[str, str]] = {
    # JavaScript
    "react": ("React", "framework"),
    "next": ("Next.js", "framework"),
    "vue": ("Vue", "framework"),
    "nuxt": ("Nuxt", "framework"),
    "svelte": ("Svelte", "framework"),
    "@sveltejs/kit": ("SvelteKit", "framework"),
    "@angular/core": ("Angular", "framework"),
    "express": ("Express", "framework"),
    "fastify": ("Fastify", "framework"),
    "@nestjs/core": ("NestJS", "framework"),
    "koa": ("Koa", "framework"),
    "electron": ("Electron", "framework"),
    "react-native": ("React Native", "framework"),
    "expo": ("Expo", "framework"),
    "astro": ("Astro", "framework"),
    "@remix-run/react": ("Remix", "framework"),
    "tailwindcss": ("Tailwind CSS", "library"),
    "vite": ("Vite", "tool"),
    "webpack": ("webpack", "tool"),
    "typescript": ("TypeScript", "tool"),
    "jest": ("Jest", "tool"),
    "vitest": ("Vitest", "tool"),
    "prisma": ("Prisma", "library"),
    "@prisma/client": ("Prisma", "library"),
    "mongoose": ("Mongoose", "library"),
    "sequelize": ("Sequelize", "library"),
    "socket.io": ("Socket.IO", "library"),
    "three": ("Three.js", "library"),
    "d3": ("D3", "library"),
    "redux": ("Redux", "library"),
    "@reduxjs/toolkit": ("Redux Toolkit", "library"),
    "@tanstack/react-query": ("TanStack Query", "library"),
    "graphql": ("GraphQL", "library"),
    "@apollo/client": ("Apollo Client", "library"),
    "axios": ("Axios", "library"),
    "@supabase/supabase-js": ("Supabase", "library"),
    "firebase": ("Firebase", "library"),
    "openai": ("OpenAI SDK", "library"),
    "langchain": ("LangChain", "library"),
    "@tensorflow/tfjs": ("TensorFlow.js", "library"),
    "bootstrap": ("Bootstrap", "library"),
    # Python
    "django": ("Django", "framework"),
    "flask": ("Flask", "framework"),
    "fastapi": ("FastAPI", "framework"),
    "torch": ("PyTorch", "library"),
    "tensorflow": ("TensorFlow", "library"),
    "keras": ("Keras", "library"),
    "scikit-learn": ("scikit-learn", "library"),
    "pandas": ("pandas", "library"),
    "numpy": ("NumPy", "library"),
    "opencv-python": ("OpenCV", "library"),
    "opencv-python-headless": ("OpenCV", "library"),
    "streamlit": ("Streamlit", "framework"),
    "gradio": ("Gradio", "framework"),
    "transformers": ("Hugging Face Transformers", "library"),
    "sqlalchemy": ("SQLAlchemy", "library"),
    "celery": ("Celery", "library"),
    "pytest": ("pytest", "tool"),
    "ultralytics": ("Ultralytics YOLO", "library"),
    "selenium": ("Selenium", "library"),
    "scrapy": ("Scrapy", "framework"),
    "requests": ("Requests", "library"),
    # PHP
    "laravel/framework": ("Laravel", "framework"),
    "symfony/framework-bundle": ("Symfony", "framework"),
    "livewire/livewire": ("Livewire", "library"),
    "filament/filament": ("Filament", "library"),
    # Ruby / Go / Rust / Dart
    "rails": ("Ruby on Rails", "framework"),
    "github.com/gin-gonic/gin": ("Gin", "framework"),
    "github.com/labstack/echo/v4": ("Echo", "framework"),
    "github.com/gofiber/fiber/v2": ("Fiber", "framework"),
    "actix-web": ("Actix Web", "framework"),
    "tokio": ("Tokio", "library"),
    "rocket": ("Rocket", "framework"),
    "axum": ("Axum", "framework"),
    "serde": ("Serde", "library"),
    "flutter": ("Flutter", "framework"),
}

MANIFESTS = [
    "package.json",
    "requirements.txt",
    "pyproject.toml",
    "composer.json",
    "pubspec.yaml",
    "Gemfile",
    "go.mod",
    "Cargo.toml",
]


def _norm_py(name: str) -> str:
    return re.split(r"[<>=!~\[;\s]", name.strip(), maxsplit=1)[0].lower().replace("_", "-")


def parse_dependencies(filename: str, content: str) -> list[str]:
    """Dependency names declared in a manifest. Returns [] if it can't be read."""
    try:
        if filename == "package.json":
            data = json.loads(content)
            return list({**(data.get("dependencies") or {}), **(data.get("devDependencies") or {})})
        if filename == "composer.json":
            data = json.loads(content)
            return [
                k
                for k in {**(data.get("require") or {}), **(data.get("require-dev") or {})}
                if "/" in k
            ]
        if filename == "requirements.txt":
            return [
                _norm_py(line)
                for line in content.splitlines()
                if line.strip() and not line.strip().startswith(("#", "-"))
            ]
        if filename == "pyproject.toml":
            data = tomllib.loads(content)
            deps = list(data.get("project", {}).get("dependencies", []))
            deps += list(data.get("tool", {}).get("poetry", {}).get("dependencies", {}))
            return [d for d in (_norm_py(x) for x in deps) if d and d != "python"]
        if filename == "Cargo.toml":
            return list(tomllib.loads(content).get("dependencies", {}))
        if filename == "go.mod":
            return re.findall(r"^\s*(?:require\s+)?([\w.\-]+/[\w.\-/]+)\s+v", content, re.M)
        if filename == "Gemfile":
            return re.findall(r"""^\s*gem\s+['"]([^'"]+)['"]""", content, re.M)
        if filename == "pubspec.yaml":
            block = re.search(r"^dependencies:\s*\n((?:[ \t]+.*\n?)+)", content, re.M)
            return re.findall(r"^[ \t]{2}([a-z_][\w]*)\s*:", block.group(1), re.M) if block else []
    except (ValueError, tomllib.TOMLDecodeError):
        return []
    return []


def detect_technologies(
    paths: list[str], manifests: dict[str, str], languages: dict[str, int]
) -> dict:
    found: dict[str, dict] = {}

    def add(name: str, category: str, evidence: str):
        entry = found.setdefault(name, {"name": name, "category": category, "evidence": []})
        if evidence not in entry["evidence"] and len(entry["evidence"]) < 3:
            entry["evidence"].append(evidence)

    for path in paths:
        for pattern, name, category in FILE_SIGNATURES:
            if pattern.search(path):
                add(name, category, f"file: {path}")

    other_libraries: list[dict] = []
    for filename, content in manifests.items():
        for dep in parse_dependencies(filename, content):
            known = KNOWN_DEPENDENCIES.get(dep) or KNOWN_DEPENDENCIES.get(dep.lower())
            if known:
                add(known[0], known[1], f'{filename} dependency "{dep}"')
            elif len(other_libraries) < 40:
                other_libraries.append({"name": dep, "evidence": filename})

    total = sum(languages.values()) or 1
    langs = [
        {"name": lang, "bytes": size, "percent": round(size * 100 / total, 1)}
        for lang, size in sorted(languages.items(), key=lambda kv: -kv[1])
    ]

    def by_cat(c):
        return sorted(
            (v for v in found.values() if v["category"] == c), key=lambda v: v["name"].lower()
        )  # noqa: E731

    return {
        "languages": langs,
        "frameworks": by_cat("framework"),
        "libraries": by_cat("library"),
        "tools": by_cat("tool"),
        "other_dependencies": other_libraries,
    }


def package_json_scripts(content: str | None) -> dict[str, str]:
    if not content:
        return {}
    try:
        scripts = json.loads(content).get("scripts") or {}
        return {k: v for k, v in scripts.items() if isinstance(v, str)}
    except ValueError:
        return {}
