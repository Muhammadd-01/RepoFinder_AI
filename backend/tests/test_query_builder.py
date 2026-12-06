import pytest

from repofinder.services.query_builder import (
    MAX_QUERY_CHARS,
    STAGE_ANY,
    STAGE_EXACT,
    STAGE_FORMS,
    STAGE_README,
    build_plan,
    parse_query,
    word_forms,
)


def plan_for(text, filters=None):
    return build_plan(parse_query(text), filters or [])


@pytest.mark.parametrize(
    "text, keywords",
    [
        ("AI Chatbot", ["ai", "chatbot"]),
        ("Laravel CRM", ["laravel", "crm"]),
        ("React Admin Dashboard", ["react", "admin", "dashboard"]),
        ("Hospital Management System", ["hospital", "management", "system"]),
        (
            "A website that detects objects using a camera",
            ["website", "detects", "objects", "camera"],
        ),
        ("An open-source alternative to Photoshop", ["alternative", "photoshop"]),
        ("I'm looking for a python automation project", ["python", "automation"]),
        ("C++ game engine", ["c++", "game", "engine"]),
        ("C# and node.js", ["c#", "node.js"]),
        ("flutter flutter apps", ["flutter", "apps"]),
    ],
)
def test_keywords_keep_every_meaningful_word(text, keywords):
    assert parse_query(text).keywords == keywords


def test_no_hardcoded_subjects_any_word_is_searched():
    assert parse_query("zxqvbn quantumfoo").keywords == ["zxqvbn", "quantumfoo"]


def test_all_filler_query_still_searches_something():
    assert parse_query("show me the best one").keywords == ["show", "me", "the", "best", "one"]


def test_phrases_qualifiers_and_exclusions():
    p = parse_query('"object detection" language:python stars:>100 -tensorflow camera')
    assert p.phrases == ["object detection"]
    assert p.qualifiers == ["language:python", "stars:>100"]
    assert p.excluded == ["tensorflow"]
    assert p.keywords == ["camera"]


def test_unknown_qualifier_is_treated_as_text():
    assert parse_query("react:hooks").keywords == ["react", "hooks"]


def test_negated_qualifier_passes_through():
    assert parse_query("crm -language:php").qualifiers == ["-language:php"]


def test_never_adds_filters_on_its_own():
    for stage in plan_for("machine learning"):
        for banned in ("language:", "stars:", "forks:", "created:", "pushed:"):
            assert banned not in stage.query


def test_stages_relax_from_strict_to_any():
    stages = plan_for("website detects objects camera")
    assert [s.level for s in stages] == [STAGE_EXACT, STAGE_README, STAGE_FORMS, STAGE_ANY]
    assert stages[0].query == "website detects objects camera"
    assert stages[1].query.endswith("in:name,description,topics,readme")
    assert stages[2].query.startswith("(")
    assert " OR " in stages[2].query


def test_or_stage_respects_operator_limit():
    stages = plan_for("one1 two2 three3 four4 five5 six6 seven7 eight8")
    or_query = stages[-1].query
    assert or_query.count(" OR ") <= 4


def test_single_keyword_has_no_or_stage():
    assert STAGE_ANY not in [s.level for s in plan_for("blockchain")]


def test_filters_are_appended_to_every_stage():
    for stage in plan_for("crm laravel", ["language:php"]):
        assert "language:php" in stage.query


def test_user_in_qualifier_disables_readme_stage():
    levels = [s.level for s in plan_for("crm laravel in:name")]
    assert STAGE_README not in levels


def test_explicit_boolean_query_is_used_as_written():
    stages = plan_for("react OR vue")
    assert len(stages) == 1
    assert stages[0].query == "react OR vue"


def test_long_queries_are_capped():
    parsed = parse_query(" ".join(f"word{i}" for i in range(30)))
    assert parsed.truncated
    for stage in build_plan(parsed, []):
        assert len(stage.query) <= MAX_QUERY_CHARS


def test_very_long_words_fit_the_limit():
    stages = plan_for(" ".join(["x" * 60] * 6))
    assert all(len(s.query) <= MAX_QUERY_CHARS for s in stages)


def test_word_forms_are_rule_based():
    assert word_forms("tracks") == ["tracks", "track", "tracker", "tracking"]
    assert word_forms("habits")[:2] == ["habits", "habit"]
    assert word_forms("c++") == ["c++"]


def test_description_query_drops_filler_and_expands_forms():
    stages = plan_for("a repo that tracks my activity")
    assert stages[0].query == "tracks activity"
    forms = next(s for s in stages if s.level == STAGE_FORMS)
    assert "(tracks OR track OR tracker OR tracking)" in forms.query
    assert forms.query.count(" OR ") <= 5
