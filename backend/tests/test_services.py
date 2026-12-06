import json

from repofinder.services import readme_service, structure_service, technology_service
from repofinder.services.explanation_service import rule_based_summary
from repofinder.services.repository_service import _count_from_link, validate_full_name

README = """# Demo

Demo is a small tool that turns spreadsheets into dashboards for teams.

## Features

- Fast import
- Live charts

## Installation

### Requirements

- Node 20 or higher

### On local:

```bash
$ git clone https://github.com/a/demo
npm install
cp .env.example .env
npm run dev
Open the dashboard in your browser now.
```

```python
print("not a shell command")
```

## License

MIT
"""


def test_readme_analysis_extracts_cited_facts():
    a = readme_service.analyze_readme(README)
    assert a["has_readme"]
    assert a["overview"].startswith("Demo is a small tool")
    assert [f["text"] for f in a["features"]] == ["Fast import", "Live charts"]
    assert a["features"][0]["source"] == "README: Features"
    assert a["install"]["prerequisites"][0]["text"] == "Node 20 or higher"
    steps = {s["command"]: s for s in a["install"]["steps"]}
    assert list(steps) == [
        "git clone https://github.com/a/demo",
        "npm install",
        "cp .env.example .env",
        "npm run dev",
    ]
    assert steps["npm install"]["kind"] == "install"
    assert steps["cp .env.example .env"]["kind"] == "env"
    assert steps["npm run dev"]["kind"] == "run"
    assert steps["npm run dev"]["source"] == "README: On local:"
    assert a["motivation"] is None and a["audience"] is None


def test_missing_readme():
    a = readme_service.analyze_readme(None)
    assert a["has_readme"] is False and a["install"]["steps"] == []


def test_technology_detection_has_evidence():
    pkg = json.dumps(
        {"dependencies": {"react": "^19", "left-pad": "1"}, "devDependencies": {"vite": "7"}}
    )
    tech = technology_service.detect_technologies(
        ["package.json", "Dockerfile", ".github/workflows/ci.yml"],
        {"package.json": pkg},
        {"JavaScript": 900, "CSS": 100},
    )
    names = {t["name"]: t for t in tech["frameworks"] + tech["tools"]}
    assert "React" in names and "Docker" in names and "GitHub Actions" in names
    assert names["Docker"]["evidence"] == ["file: Dockerfile"]
    assert tech["other_dependencies"] == [{"name": "left-pad", "evidence": "package.json"}]
    assert tech["languages"][0] == {"name": "JavaScript", "bytes": 900, "percent": 90.0}


def test_parse_dependencies_formats():
    assert technology_service.parse_dependencies(
        "requirements.txt", "Django>=5\n# c\nnumpy==2\n"
    ) == [
        "django",
        "numpy",
    ]
    assert technology_service.parse_dependencies(
        "composer.json", '{"require":{"php":"^8","laravel/framework":"^11"}}'
    ) == ["laravel/framework"]
    assert technology_service.parse_dependencies("package.json", "not json") == []


def test_structure_explanation():
    tree = [
        {"path": "frontend/src/main.jsx", "type": "blob"},
        {"path": "backend/app.py", "type": "blob"},
        {"path": "package.json", "type": "blob"},
        {"path": "README.md", "type": "blob"},
    ]
    s = structure_service.explain_structure(tree, False)
    assert s["layout"] == "Separate frontend and backend folders."
    assert s["config_files"] == ["package.json"] and s["docs"] == ["README.md"]
    assert s["total_files"] == 4
    assert s["folders"][0]["description"].startswith("Usually holds")


def test_rule_based_summary_never_invents():
    out = rule_based_summary({"name": "x", "owner": {"login": "o"}, "language": None}, {})
    assert out["summary"] == "x is a project by @o."
    assert out["audience"] is None and out["features"] == []


def test_validate_and_link_count():
    assert validate_full_name("octo", "repo.js") == "octo/repo.js"
    for bad in [("-x", "y"), ("a", ".."), ("a/b", "c")]:
        try:
            validate_full_name(*bad)
            raise AssertionError(bad)
        except Exception as exc:  # noqa: BLE001
            assert "valid" in str(exc)
    link = '<https://api.github.com/x?per_page=1&page=2>; rel="next", <https://api.github.com/x?per_page=1&page=70>; rel="last"'
    assert _count_from_link(link, 1) == 70
    assert _count_from_link(None, 1) == 1
