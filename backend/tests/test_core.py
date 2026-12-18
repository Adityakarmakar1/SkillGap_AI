import os, sys
os.environ.setdefault("SKILLGAP_MOCK_LLM","1")
sys.path.insert(0, os.path.join(os.path.dirname(__file__),".."))
from app import services as S

def test_normalize_alias():
    assert S.normalize_skill("python scripting")=="Python"
    assert S.normalize_skill("Postgres")=="PostgreSQL"
    assert S.normalize_skill("underwater basket weaving") is None

def test_score_gaps_states_and_math():
    required=[{"skill_name":"Python","required_level":4,"weight":3,"mandatory":True},
              {"skill_name":"SQL","required_level":4,"weight":3,"mandatory":True},
              {"skill_name":"Apache Spark","required_level":3,"weight":2,"mandatory":True},
              {"skill_name":"Cloud Platforms","required_level":3,"weight":1,"mandatory":False}]
    items,align=S.score_gaps(required,{"Python":3,"SQL":4},{"Apache Spark":1},"Rahul","Data Engineer")
    states={i["skill_name"]:i["state"] for i in items}
    assert states=={"Python":"confirmed_gap","SQL":"no_gap","Apache Spark":"potential_gap",
                    "Cloud Platforms":"insufficient_evidence"}
    # earned: Python half of 3=1.5, SQL 3, Spark quarter of 2=0.5, Cloud 0 -> 5/9
    assert align==round(100*5/9,1)

def test_extraction_evidence_and_negation():
    out=S.extract_local("Advanced Python developer. No RAG experience yet. Basic SQL queries.")
    by={s["skill_name"]:s for s in out}
    assert by["Python"]["claimed_level"]>=3 and by["Python"]["evidence"]
    assert "RAG" not in by  # negated mention is not evidence, no claimed skill

def test_api_rbac_tenant_and_mvp_loop(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path}/t.db")
    # fresh import with isolated DB
    for mod in list(sys.modules):
        if mod.startswith("app."): del sys.modules[mod]
    from fastapi.testclient import TestClient
    from app.main import app
    with TestClient(app) as c:
        hr=c.post("/api/v1/auth/login",json={"email":"hr@demo.skillgap.ai","password":"Demo@123"}).json()
        H={"Authorization":f"Bearer {hr['token']}"}
        emps=c.get("/api/v1/employees",headers=H).json(); assert len(emps)==6
        # register second tenant; cross-tenant access denied
        other=c.post("/api/v1/auth/register",json={"email":"a@other.example","password":"Demo@123",
                     "name":"Other","org_name":"Other Co"}).json()
        OH={"Authorization":f"Bearer {other['token']}"}
        assert c.get("/api/v1/employees",headers=OH).json()==[]
        assert c.get(f"/api/v1/employees/{emps[0]['id']}",headers=OH).status_code==404
        # employee RBAC
        emp=c.post("/api/v1/auth/login",json={"email":"employee@demo.skillgap.ai","password":"Demo@123"}).json()
        EH={"Authorization":f"Bearer {emp['token']}"}
        assert len(c.get("/api/v1/employees",headers=EH).json())==1
        assert c.post("/api/v1/employees",headers=EH,json={"full_name":"X"}).status_code==403
        # MVP loop: extract -> review -> gap -> plan -> approve -> assess -> recalc
        kav=[e for e in emps if e["full_name"]=="Kavita Singh"][0]
        ext=c.post(f"/api/v1/employees/{kav['id']}/extract",headers=H,json={}).json()
        assert ext["extracted"] and all(s["evidence"] for s in ext["extracted"])
        for s in ext["extracted"]:
            c.post(f"/api/v1/employees/{kav['id']}/skills/{s['id']}/review",headers=H,json={"action":"confirm"})
        gap=c.post(f"/api/v1/employees/{kav['id']}/gap-analysis",headers=H).json()
        assert 0<=gap["alignment_score"]<=100 and gap["items"]
        plan=c.post(f"/api/v1/employees/{kav['id']}/learning-plans/generate",headers=H).json()
        assert plan["items"]
        assert c.post(f"/api/v1/learning-plans/{plan['id']}/approve",headers=H).json()["status"]=="approved"
        assessments=c.get("/api/v1/assessments",headers=H).json()
        attempt=c.post(f"/api/v1/assessments/{assessments[0]['id']}/assign",headers=H,
                       json={"employee_id":kav["id"]}).json()
        detail=c.get(f"/api/v1/assessment-attempts/{attempt['attempt_id']}",headers=H).json()
        answers={str(q["id"]):(2 if "immutable" in q["prompt"] else 1 if "generator" in q["prompt"] else 1)
                 for q in detail["questions"] if q["type"]=="mcq"}
        res=c.post(f"/api/v1/assessment-attempts/{attempt['attempt_id']}/submit",headers=H,
                   json={"answers":answers}).json()
        assert res["score"]==100.0 and res["needs_human_review"] is True
        hist=c.get(f"/api/v1/employees/{kav['id']}/gap-history",headers=H).json()
        assert len(hist)>=2  # history preserved, recalculated
        # import preview errors never silently discarded
        files={"file":("e.csv",b"name,email\nGood Person,good@x.example\n,bad\nNo Email Person,notanemail\n","text/csv")}
        prev=c.post("/api/v1/employees/import/preview",headers=H,files=files).json()
        assert prev["valid_count"]==1 and prev["error_count"]==2
        # document upload + process
        files={"file":("resume.txt",b"Expert Python and SQL. Built ETL pipelines with Apache Spark.","text/plain")}
        doc=c.post("/api/v1/documents/upload",headers=H,files=files,data={"employee_id":kav["id"]}).json()
        assert doc["status"]=="awaiting_review"
        proc=c.post(f"/api/v1/documents/{doc['id']}/process",headers=H).json()
        assert proc["status"]=="completed"

def test_agent_workflow_resume_persists_training_plan(tmp_path, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path}/wf.db")
    monkeypatch.setenv("SKILLGAP_MOCK_LLM", "1")
    for mod in list(sys.modules):
        if mod.startswith("app."): del sys.modules[mod]
    from fastapi.testclient import TestClient
    from app.main import app
    with TestClient(app) as c:
        hr=c.post("/api/v1/auth/login",json={"email":"hr@demo.skillgap.ai","password":"Demo@123"}).json()
        H={"Authorization":f"Bearer {hr['token']}"}
        emps=c.get("/api/v1/employees",headers=H).json()
        vik=[e for e in emps if e["full_name"]=="Vikram Rao"][0]
        assert c.get(f"/api/v1/employees/{vik['id']}/learning-plans",headers=H).json()==[]
        run=c.post(f"/api/v1/employees/{vik['id']}/agent-workflow",headers=H).json()
        assert run["status"]=="awaiting_review", run
        skills=c.get(f"/api/v1/employees/{vik['id']}/skills",headers=H).json()
        pending=[s["id"] for s in skills if s["verification_status"]=="pending_review"]
        done=c.post(f"/api/v1/agent-runs/{run['workflow_id']}/resume",headers=H,
                    json={"approved_skill_ids":pending}).json()
        assert done["status"]=="completed", done
        assert done.get("learning_plan_id"), done
        assert done["alignment_score"] is not None
        plans=c.get(f"/api/v1/employees/{vik['id']}/learning-plans",headers=H).json()
        assert len(plans)==1 and plans[0]["status"]=="draft" and len(plans[0]["items"])>=4, plans
        # repeated resume/retry must not duplicate the plan
        again=c.post(f"/api/v1/agent-runs/{run['workflow_id']}/resume",headers=H,
                     json={"approved_skill_ids":[]}).json()
        assert again["status"]=="completed"
        plans2=c.get(f"/api/v1/employees/{vik['id']}/learning-plans",headers=H).json()
        assert len(plans2)==1 and plans2[0]["id"]==plans[0]["id"]
