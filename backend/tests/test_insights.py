import json
from datetime import UTC, datetime

from repofinder.services import insights, ranking

NOW = datetime(2026, 12, 7, tzinfo=UTC)


def item(name, desc, topics=(), stars=0):
    return {
        "id": hash(name) % 10_000,
        "name": name,
        "description": desc,
        "topics": list(topics),
        "stars": stars,
    }


def test_best_matches_keeps_full_matches_ranked_by_popularity():
    items = [
        item("tracker", "tracks activity on your desktop", stars=10),
        item("activity-feed", "an activity feed", stars=90_000),
        item("activitywatch", "automated time tracker for your activity", stars=20_000),
        item("tracking-lib", "tracking activity of models", stars=3_000),
    ]
    kept, hidden, fallback = ranking.best_matches(items, ["tracks", "activity"], keep_order=False)
    assert [k["name"] for k in kept] == ["activitywatch", "tracking-lib", "tracker"]
    assert hidden == 1 and fallback is False


def test_best_matches_falls_back_to_partial_when_few_exact():
    items = [item("a", "alpha beta"), item("b", "alpha"), item("c", "gamma")]
    kept, hidden, fallback = ranking.best_matches(items, ["alpha", "beta"], keep_order=True)
    assert [k["name"] for k in kept] == ["a", "b"] and fallback is True and hidden == 1


def test_categorize_uses_signals_only():
    assert ranking.categorize(item("x", "A Discord bot for moderation", ["discord-bot"])) == "Bot"
    assert (
        ranking.categorize(item("awesome-go", "A curated list of Go things", ["awesome"]))
        == "Awesome list"
    )
    assert ranking.categorize(item("thing", "does stuff")) == "Other"


def test_health_score_explains_every_part():
    repo = {
        "archived": False,
        "stargazers_count": 1000,
        "open_issues_count": 10,
        "license": {"spdx_id": "MIT"},
    }
    activity = {
        "last_commit_at": "2026-12-01T00:00:00Z",
        "commits_last_90_days": 40,
        "contributors": 12,
        "latest_release": {"published_at": "2026-10-01T00:00:00Z"},
    }
    readme = {"has_readme": True, "overview": "x", "install": {"steps": [1]}, "features": []}
    h = insights.health_score(repo, activity, readme, NOW)
    assert sum(p["weight"] for p in h["parts"]) == 100
    assert all(p["detail"] for p in h["parts"])
    assert h["grade"] == "A" and 85 <= h["score"] <= 100
    archived = insights.health_score({**repo, "archived": True, "license": None}, {}, {}, NOW)
    assert archived["score"] < h["score"] and archived["parts"][0]["points"] == 0


def test_ask_readme_quotes_and_admits_gaps():
    md = "# Tool\n\nTool turns CSV files into charts quickly.\n\n## Docker\n\nRun it with Docker Compose for production.\n\n```bash\ndocker compose up\n```\n"
    res = insights.ask_readme(md, "does it support docker?")
    assert res["terms"] == ["docker"]
    assert res["answers"][0]["source"] == "README: Docker"
    assert (
        insights.ask_readme(md, "kubernetes helm")["message"] == "The README doesn't mention this."
    )
    assert insights.ask_readme(None, "docker")["answers"] == []


def test_declared_dependencies():
    pkg = json.dumps({"dependencies": {"react": "^18.2.0"}, "devDependencies": {"vite": "5.0.0"}})
    deps = insights.declared_dependencies("package.json", pkg)
    assert deps[0] == {"name": "react", "spec": "^18.2.0", "ecosystem": "npm", "dev": False}
    assert deps[1]["dev"] is True
    py = insights.declared_dependencies(
        "requirements.txt", "Django>=4.2 # web\nrequests[socks]==2.31\n-r other.txt\n"
    )
    assert [(d["name"], d["spec"]) for d in py] == [("Django", ">=4.2"), ("requests", "==2.31")]
    assert insights._major("^18.2.0") == 18 and insights._major("*") is None
