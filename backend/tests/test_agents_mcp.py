"""Tests for the LangGraph agents layer + MCP client/servers.

Run from backend/:  .venv/bin/python -m pytest tests/test_agents_mcp.py -q
No real credentials are used: the LLM is the explicit deterministic mock
fixture, and MCP tests cover stdio discovery + not_configured behaviour.
"""
import os
import sys

sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import pytest

from app.agents import (
    extract_skills_llm,
    generate_learning_items,
    resume_skill_workflow,
    run_skill_workflow,
    score_gaps,
)
from app.mcp_client import (
    INTEGRATIONS,
    call_tool_sync,
    integration_status,
    list_tools_live_sync,
)

TAXONOMY = [
    {"skill_name": "Python", "category": "Programming", "aliases": ["python"]},
    {"skill_name": "React", "category": "Frontend", "aliases": ["react"]},
    {"skill_name": "SQL", "category": "Databases", "aliases": ["sql"]},
    {"skill_name": "RAG", "category": "AI/ML", "aliases": ["rag", "vector search"]},
]
REQUIRED = [
    {"skill_name": "Python", "required_level": 4, "weight": 3, "mandatory": True},
    {"skill_name": "React", "required_level": 3, "weight": 2, "mandatory": True},
    {"skill_name": "SQL", "required_level": 4, "weight": 2, "mandatory": True},
    {"skill_name": "RAG", "required_level": 3, "weight": 2, "mandatory": False},
]
RESUME = (
    "Expert in Python building FastAPI services for four years. "
    "Built React dashboards for recruiters. "
    "Basic SQL queries for reporting."
)
LLM_ENV = ["GROQ_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "SKILLGAP_MOCK_LLM"]
CRED_ENV = [
    "SLACK_BOT_TOKEN",
    "GOOGLE_SERVICE_ACCOUNT_JSON",
    "GOOGLE_APPLICATION_CREDENTIALS",
]


@pytest.fixture(autouse=True)
def clean_env(monkeypatch):
    for var in LLM_ENV + CRED_ENV:
        monkeypatch.delenv(var, raising=False)


# --------------------------------------------------------------- score_gaps
def test_score_gaps_alignment_math():
    items, alignment = score_gaps(
        REQUIRED,
        verified={"Python": 4, "React": 2},   # met=full 3; 1-below=half of 2
        claimed={"Python": 4, "React": 3, "SQL": 4},  # SQL claimed-only>=req: half of 2
    )  # RAG: no evidence -> 0. Earned 3+1+1+0=5 of 9.
    assert alignment == pytest.approx(55.6)
    by_skill = {i["skill_name"]: i for i in items}
    assert by_skill["Python"]["state"] == "no_gap"
    assert by_skill["Python"]["gap"] == 0
    assert by_skill["React"]["state"] == "confirmed_gap"
    assert by_skill["React"]["gap"] == 1
    assert by_skill["SQL"]["state"] == "potential_gap"
    assert by_skill["SQL"]["gap"] is None  # a claim is not a measurement
    assert by_skill["RAG"]["state"] == "insufficient_evidence"
    assert "unknown, not absent" in by_skill["RAG"]["explanation"]


def test_score_gaps_two_levels_below_and_claim_below_required():
    items, alignment = score_gaps(
        REQUIRED,
        verified={"SQL": 2},        # 2 below required 4 -> confirmed, 0 credit
        claimed={"SQL": 2, "RAG": 2},  # RAG claimed below required -> 0 credit
    )
    by_skill = {i["skill_name"]: i for i in items}
    assert by_skill["SQL"]["state"] == "confirmed_gap"
    assert by_skill["SQL"]["gap"] == 2
    assert by_skill["SQL"]["earned_weight"] == 0
    assert by_skill["RAG"]["state"] == "potential_gap"
    assert by_skill["RAG"]["earned_weight"] == 0
    assert alignment == 0.0


def test_score_gaps_empty_required():
    assert score_gaps([], {}, {}) == ([], 0.0)


def test_generate_learning_items_phases():
    gap_items, _ = score_gaps(REQUIRED, verified={"Python": 4}, claimed={})
    items = generate_learning_items(gap_items, catalog=[])
    skills = {i["skill_name"] for i in items}
    assert skills == {"React", "SQL", "RAG"}  # no_gap skill excluded
    sql_phases = [i["phase"] for i in items if i["skill_name"] == "SQL"]
    assert sql_phases == ["Learn", "Practice", "Project", "Reassess"]
    assert all(i["url"] is None for i in items)  # no invented external URLs


# ------------------------------------------------------------------- graph
def test_workflow_mock_llm_awaiting_review_then_resume_completes():
    result = run_skill_workflow(
        employee_id=1, resume_text=RESUME, role_name="AI Builder",
        required_competencies=REQUIRED, taxonomy=TAXONOMY,
        llm_config={"mock": True},
    )
    assert result["status"] == "awaiting_review"
    assert result["engine"] == "mock-llm (test fixture)"
    assert result["gap_items"] is None and result["learning_items"] is None
    extracted = {s["skill_name"]: s for s in result["extracted_skills"]}
    assert set(extracted) == {"Python", "React", "SQL"}
    assert all(s["tier"] == "mentioned" for s in extracted.values())
    step_status = {s["agent"]: s["status"] for s in result["steps"]}
    assert step_status["skill_intelligence"] == "completed"
    assert step_status["evidence_review"] == "awaiting_review"

    done = resume_skill_workflow(result["workflow_id"], ["Python", "React", "SQL"])
    assert done["status"] == "completed"
    by_skill = {g["skill_name"]: g for g in done["gap_items"]}
    assert by_skill["Python"]["state"] == "no_gap"          # verified 4/4
    assert by_skill["React"]["state"] == "no_gap"           # verified 3/3
    assert by_skill["SQL"]["state"] == "confirmed_gap"      # verified 2/4
    assert by_skill["SQL"]["gap"] == 2
    assert by_skill["RAG"]["state"] == "insufficient_evidence"
    # Earned: Python 3 + React 2 + SQL 0 + RAG 0 = 5 of 9.
    assert done["alignment_score"] == pytest.approx(55.6)
    learning_skills = {i["skill_name"] for i in done["learning_items"]}
    assert learning_skills == {"SQL", "RAG"}
    assert len(done["learning_items"]) == 8  # 4 phases x 2 skills
    assert all(s["status"] == "completed" for s in done["steps"])


def test_workflow_unapproved_skill_stays_claimed_only():
    result = run_skill_workflow(2, RESUME, "AI Builder", REQUIRED, TAXONOMY,
                                {"mock": True})
    done = resume_skill_workflow(result["workflow_id"], ["Python"])
    by_skill = {g["skill_name"]: g for g in done["gap_items"]}
    assert by_skill["React"]["state"] == "potential_gap"  # claimed 3, unverified
    assert by_skill["React"]["verified_level"] is None


def test_workflow_insufficient_evidence_routes_to_manual_review():
    result = run_skill_workflow(
        3, "Basic SQL queries for reporting.", "AI Builder",
        REQUIRED, TAXONOMY, {"mock": True},
    )
    assert result["status"] == "needs_manual_review"
    assert len(result["extracted_skills"]) < 2
    assert result["gap_items"] is None


def test_workflow_llm_not_configured_is_honest():
    result = run_skill_workflow(4, RESUME, "AI Builder", REQUIRED, TAXONOMY, None)
    assert result["status"] == "llm_not_configured"
    assert result["extracted_skills"] == []
    assert "none" in result["engine"]


def test_extract_skills_llm_mock_and_unconfigured():
    skills, engine = extract_skills_llm(RESUME, TAXONOMY, {"mock": True})
    assert engine == "mock-llm (test fixture)"
    assert {s["skill_name"] for s in skills} == {"Python", "React", "SQL"}
    skills, engine = extract_skills_llm(RESUME, TAXONOMY)
    assert skills == [] and "none" in engine


def test_resume_unknown_workflow():
    result = resume_skill_workflow("does-not-exist", ["Python"])
    assert result["status"] == "needs_manual_review"


# --------------------------------------------------------------------- MCP
def test_integration_status_never_fakes_connection(monkeypatch):
    status = integration_status("slack")
    assert status["status"] == "not_configured"
    assert status["missing_env"] == ["SLACK_BOT_TOKEN"]
    assert {t["name"] for t in status["tools"]} == {
        "send_learning_notification", "send_manager_review_notification",
    }
    monkeypatch.setenv("SLACK_BOT_TOKEN", "xoxb-test-presence-only")
    assert integration_status("slack")["status"] == "connected"
    # Google: either credential form counts.
    assert integration_status("google_drive")["status"] == "not_configured"
    monkeypatch.setenv("GOOGLE_APPLICATION_CREDENTIALS", "/tmp/sa.json")
    assert integration_status("google_drive")["status"] == "connected"
    assert set(INTEGRATIONS) == {
        "google_drive", "google_sheets", "google_calendar", "slack",
    }


def test_mcp_stdio_discovery_slack_lists_both_tools():
    tools = list_tools_live_sync("slack")
    assert {t["name"] for t in tools} == {
        "send_learning_notification", "send_manager_review_notification",
    }
    assert all(t["description"] for t in tools)


@pytest.mark.parametrize(
    "name,expected",
    [
        ("google_drive", {"search_employee_documents",
                          "retrieve_authorized_document",
                          "search_learning_resources"}),
        ("google_sheets", {"import_employee_records",
                           "retrieve_competency_framework",
                           "export_skill_report"}),
        ("google_calendar", {"create_learning_event", "schedule_assessment",
                             "update_learning_event"}),
    ],
)
def test_mcp_stdio_discovery_google_servers(name, expected):
    tools = list_tools_live_sync(name)
    assert {t["name"] for t in tools} == expected


def test_call_tool_without_credentials_returns_not_configured():
    result = call_tool_sync(
        "slack", "send_learning_notification",
        {"channel": "#learning", "text": "hello"},
    )
    assert result["ok"] is False
    assert result["error"] == "not_configured"
    assert result["missing_env"] == ["SLACK_BOT_TOKEN"]

    result = call_tool_sync(
        "google_drive", "search_employee_documents", {"query": "Priya resume"}
    )
    assert result["ok"] is False
    assert result["error"] == "not_configured"
    assert set(result["missing_env"]) == {
        "GOOGLE_SERVICE_ACCOUNT_JSON", "GOOGLE_APPLICATION_CREDENTIALS",
    }


def test_call_tool_argument_validation():
    assert call_tool_sync("slack", "nope", {})["error"] == "unknown_tool"
    missing = call_tool_sync("slack", "send_learning_notification",
                             {"channel": "#learning"})
    assert missing["error"] == "invalid_argument"
    extra = call_tool_sync(
        "slack", "send_learning_notification",
        {"channel": "#learning", "text": "hi", "admin": "true"},
    )
    assert extra["error"] == "invalid_argument"
    assert call_tool_sync("nope", "x", {})["error"] == "unknown_integration"
