"""Regression tests for the 2026-12-18 backend bug hunt.

Covers: readiness thresholds vs UI labels, no-role/all-unknown semantics,
export route shadowing, validation 500s, duplicate records, RBAC/tenant
leaks (documents, agent runs, notifications, overview activity, trends),
assessment double-submit/assign dedupe, report denominators/content,
plan-item status/catalog fields, unknown API routes, token shape.
"""
import os, sys
os.environ.setdefault("SKILLGAP_MOCK_LLM", "1")
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
from app import services as S


def test_traffic_light_matches_ui_bands():
    assert S.traffic_light(100, 0) == "ready"
    assert S.traffic_light(80, 0) == "ready"
    assert S.traffic_light(79.9, 0) == "small_gaps"
    assert S.traffic_light(55, 0) == "small_gaps"
    assert S.traffic_light(54.9, 0) == "needs_training"
    assert S.traffic_light(54.9, 3) == "unknown"  # pending evidence
    assert S.traffic_light(0, 0) == "needs_training"


def test_score_gaps_no_requirements_and_bad_levels():
    assert S.score_gaps([], {}, {}) == ([], 0.0)  # not a free 100% "ready"
    items, align = S.score_gaps(
        [{"skill_name": "Python", "required_level": 9, "weight": -2}],
        {"Python": 99}, {})
    assert items[0]["required_level"] == 5 and items[0]["verified_level"] == 5
    assert align == 100.0


def _reset_app_modules():
    # Deleting sys.modules entries is not enough: the `app` package keeps
    # submodule attributes, and `from . import models` then reuses the old
    # module (with the old DB engine). Clear both.
    pkg = sys.modules.get("app")
    for mod in list(sys.modules):
        if mod.startswith("app."):
            del sys.modules[mod]
            if pkg is not None and hasattr(pkg, mod.split(".")[1]):
                delattr(pkg, mod.split(".")[1])


def _client(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path}/bug.db")
    monkeypatch.setenv("SKILLGAP_MOCK_LLM", "1")
    _reset_app_modules()
    from fastapi.testclient import TestClient
    from app.main import app
    return TestClient(app, raise_server_exceptions=False)


import pytest


@pytest.fixture(autouse=True)
def _cleanup_app_modules():
    yield
    _reset_app_modules()  # leave no stale DB engine for the next test file


def _login(c, email):
    r = c.post("/api/v1/auth/login", json={"email": email, "password": "Demo@123"})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


def test_api_bug_hunt_regressions(tmp_path, monkeypatch):
    with _client(tmp_path, monkeypatch) as c:
        H = _login(c, "hr@demo.skillgap.ai")
        AD = _login(c, "admin@demo.skillgap.ai")
        EM = _login(c, "employee@demo.skillgap.ai")
        emps = c.get("/api/v1/employees", headers=H).json()
        assert len(emps) == 6
        priya = emps[0]

        # export.csv must not be shadowed by /employees/{emp_id}
        r = c.get("/api/v1/employees/export.csv", headers=H)
        assert r.status_code == 200 and "Priya Sharma" in r.text
        assert c.get("/api/v1/employees/export.csv", headers=EM).status_code == 403

        # unknown API route is JSON 404, not SPA HTML 200
        r = c.get("/api/v1/nope", headers=H)
        assert r.status_code == 404 and r.json()["detail"] == "Not found"

        # malformed-but-signed token (no sub) is 401, not 500
        import jwt as pyjwt
        bad = pyjwt.encode({}, "dev-only-change-me", algorithm="HS256")
        r = c.get("/api/v1/employees", headers={"Authorization": f"Bearer {bad}"})
        assert r.status_code == 401 and isinstance(r.json()["detail"], str)

        # validation errors are 400 {detail}, never 500
        for method, url, hd, body in [
            ("post", "/api/v1/employees", H, {}),
            ("post", "/api/v1/skills", H, {}),
            ("post", "/api/v1/job-roles", H, {}),
            ("post", "/api/v1/assessments", H, {}),
            ("post", "/api/v1/learning-resources", H, {}),
            ("post", "/api/v1/organizations/invitations", AD, {"role": "employee"}),
            ("post", "/api/v1/assessments/1/assign", H, {}),
            ("put", "/api/v1/job-roles/1/competencies", H,
             {"competencies": [{"skill_name": "Python", "required_level": 9}]}),
            ("put", "/api/v1/proficiency-levels", AD,
             {"levels": [{"level": "x", "name": "Y"}]}),
            ("patch", f"/api/v1/employees/{priya['id']}", H,
             {"years_experience": "many"}),
            ("post", f"/api/v1/employees/{priya['id']}/skills/1/review", H,
             {"action": "confirm", "verified_level": 99}),
        ]:
            r = getattr(c, method)(url, headers=hd, json=body)
            assert r.status_code == 400, (method, url, r.status_code, r.text)
            assert isinstance(r.json()["detail"], str)
        # failed competency PUT left stored competencies intact
        assert c.get("/api/v1/job-roles/1/competencies", headers=H).json()

        # duplicates rejected / deduped
        assert c.post("/api/v1/skills", headers=H, json={"name": "python"}).status_code == 400
        assert c.post("/api/v1/job-roles", headers=H, json={"name": "AI Builder"}).status_code == 400
        assert c.post("/api/v1/employees", headers=H,
                      json={"full_name": "Dup", "email": priya["email"]}).status_code == 400
        assert c.post("/api/v1/employees", headers=H,
                      json={"full_name": "Bad", "job_role_id": 99999}).status_code == 400
        rows = {"rows": [{"full_name": "Imp", "email": "imp@x.example"},
                         {"full_name": "Imp", "email": "imp@x.example"}]}
        assert c.post("/api/v1/employees/import/confirm", headers=H, json=rows).json() == \
            {"created": 1, "skipped": 1}
        assert c.post("/api/v1/employees/import/confirm", headers=H, json=rows).json() == \
            {"created": 0, "skipped": 2}  # double-submit is idempotent

        # no-role employee: unknown, not ready/100, excluded from avg
        nr = c.post("/api/v1/employees", headers=H,
                    json={"full_name": "No Role", "email": "nr@x.example"}).json()
        assert nr["traffic_light"] == "unknown" and nr["alignment_score"] == 0.0
        ov = c.get("/api/v1/dashboard/overview", headers=H).json()
        assert ov["ready_count"] == 2 and ov["scored_employees"] == 6
        # critical-gap denominator = people whose role requires the skill
        llm = [g for g in ov["critical_gaps"] if g["skill_name"] == "LLM APIs"]
        if llm:
            assert llm[0]["total"] == 3  # only AI Builder employees, not everyone

        # employee privacy: no org documents/agent-runs/activity/trends leak
        c.post("/api/v1/documents/upload", headers=H,
               files={"file": ("r.txt", b"Expert Python and SQL.", "text/plain")},
               data={"employee_id": priya["id"]})
        assert len(c.get("/api/v1/documents", headers=EM).json()) == 1  # own only
        other = [e for e in emps if e["full_name"] == "Rohan Mehta"][0]
        c.post("/api/v1/documents/upload", headers=H,
               files={"file": ("r2.txt", b"Expert Python.", "text/plain")},
               data={"employee_id": other["id"]})
        assert len(c.get("/api/v1/documents", headers=EM).json()) == 1
        assert c.get("/api/v1/dashboard/overview", headers=EM).json()["recent_activity"] == []
        # employee cannot mark an HR notification read
        hr_notifs = c.get("/api/v1/notifications", headers=H).json()
        assert hr_notifs
        assert c.post(f"/api/v1/notifications/{hr_notifs[0]['id']}/read",
                      headers=EM).status_code == 404

        # assessment assign dedupe + no rescore on double submit
        a = c.get("/api/v1/assessments", headers=H).json()[0]
        at1 = c.post(f"/api/v1/assessments/{a['id']}/assign", headers=H,
                     json={"employee_id": priya["id"]}).json()
        at2 = c.post(f"/api/v1/assessments/{a['id']}/assign", headers=H,
                     json={"employee_id": priya["id"]}).json()
        assert at1["attempt_id"] == at2["attempt_id"]
        det = c.get(f"/api/v1/assessment-attempts/{at1['attempt_id']}", headers=EM).json()
        ans = {str(q["id"]): 0 for q in det["questions"]}
        assert c.post(f"/api/v1/assessment-attempts/{at1['attempt_id']}/submit",
                      headers=EM, json={"answers": ans}).status_code == 200
        assert c.post(f"/api/v1/assessment-attempts/{at1['attempt_id']}/submit",
                      headers=EM, json={"answers": ans}).status_code == 409

        # generated plan items use valid status + catalog resource fields
        plan = c.post(f"/api/v1/employees/{other['id']}/learning-plans/generate",
                      headers=H).json()
        assert plan["items"]
        assert {i["status"] for i in plan["items"]} == {"not_started"}
        assert all(i["resource_title"] and i["estimated_duration"] for i in plan["items"])

        # reports: dept/role aggregate, bad employee 404, bad format 400
        dept = c.get("/api/v1/reports/department", headers=H).text
        assert "Department,Employees" in dept and "Engineering" in dept
        role = c.get("/api/v1/reports/role", headers=H).text
        assert "Role,Employees" in role and "AI Builder" in role
        assert c.get("/api/v1/reports/employee?employee_id=99999",
                     headers=H).status_code == 404
        assert c.get("/api/v1/reports/org?format=xml", headers=H).status_code == 400
        for rtype in ("employee", "department", "org", "role", "learning", "assessment"):
            for fmt in ("csv", "pdf"):
                url = f"/api/v1/reports/{rtype}?format={fmt}"
                if rtype == "employee":
                    url += f"&employee_id={priya['id']}"
                r = c.get(url, headers=H)
                assert r.status_code == 200 and len(r.content) > 100, (rtype, fmt)

        # register validation + email normalisation
        assert c.post("/api/v1/auth/register", json={
            "email": "notanemail", "password": "Demo@123",
            "name": "N", "org_name": "O"}).status_code == 400
        assert c.post("/api/v1/auth/register", json={
            "email": "new@x.example", "password": "",
            "name": "N", "org_name": "O"}).status_code == 400
        reg = c.post("/api/v1/auth/register", json={
            "email": "Boss@Other.example", "password": "Demo@123",
            "name": "Boss", "org_name": "Other"}).json()
        assert reg["user"]["email"] == "boss@other.example"
        assert c.post("/api/v1/auth/login", json={
            "email": "BOSS@other.example", "password": "Demo@123"}).status_code == 200
        # new org has learning resources (catalog) like the demo org
        OH = {"Authorization": f"Bearer {reg['token']}"}
        assert c.get("/api/v1/learning-resources", headers=OH).json()
        # cross-tenant employee id is 404 even for the other org's admin
        assert c.get(f"/api/v1/employees/{priya['id']}", headers=OH).status_code == 404


def test_skill_delete_and_workflow_dedupe(tmp_path, monkeypatch):
    with _client(tmp_path, monkeypatch) as c:
        H = _login(c, "hr@demo.skillgap.ai")
        EM = _login(c, "employee@demo.skillgap.ai")
        # unused skill can be deleted; employee cannot; in-use skill refused
        sid = c.post("/api/v1/skills", headers=H, json={"name": "Unused Skill XYZ"}).json()["id"]
        assert c.delete(f"/api/v1/skills/{sid}", headers=EM).status_code == 403
        assert c.delete(f"/api/v1/skills/{sid}", headers=H).status_code == 200
        assert c.delete(f"/api/v1/skills/{sid}", headers=H).status_code == 404
        python = [s for s in c.get("/api/v1/skills", headers=H).json() if s["name"] == "Python"][0]
        assert c.delete(f"/api/v1/skills/{python['id']}", headers=H).status_code == 400
        # double-starting a workflow returns the awaiting run, no duplicate
        kavita = [e for e in c.get("/api/v1/employees", headers=H).json()
                  if e["full_name"] == "Kavita Singh"][0]
        r1 = c.post(f"/api/v1/employees/{kavita['id']}/agent-workflow", headers=H, json={})
        assert r1.status_code == 200, r1.text
        if r1.json().get("status") == "awaiting_review":
            r2 = c.post(f"/api/v1/employees/{kavita['id']}/agent-workflow", headers=H, json={})
            assert r2.json().get("already_running") is True
            assert r2.json()["workflow_id"] == r1.json()["workflow_id"]
            runs = [r for r in c.get("/api/v1/agent-runs", headers=H).json()
                    if r["employee_id"] == kavita["id"] and r["status"] == "awaiting_review"]
            assert len(runs) == 1
