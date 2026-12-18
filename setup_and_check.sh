#!/usr/bin/env bash
# SkillGap AI complete — one-command setup + smoke check (Ubuntu)
set -e; cd "$(dirname "$0")"
echo "== Backend: venv + install =="
python3 -m venv backend/.venv
backend/.venv/bin/pip install -q -r backend/requirements.txt pytest
echo "== Tests =="
(cd backend && SKILLGAP_MOCK_LLM=1 .venv/bin/python -m pytest tests/ -q)
echo "== Frontend: install + build =="
(cd frontend && npm install --silent && npm run build)
echo "== Smoke: start backend, MVP loop =="
rm -f backend/skillgap.db
(cd backend && SKILLGAP_MOCK_LLM=1 .venv/bin/uvicorn app.main:app --port 8000 >/tmp/skillgap.log 2>&1 & echo $! > /tmp/skillgap.pid)
sleep 4
python3 - <<'PY'
import json, urllib.request
def call(path, method="GET", body=None, tok=None):
    req=urllib.request.Request("http://localhost:8000"+path, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Content-Type":"application/json", **({"Authorization":f"Bearer {tok}"} if tok else {})})
    return json.loads(urllib.request.urlopen(req, timeout=15).read())
assert call("/health")["status"]=="ok"
tok=call("/api/v1/auth/login","POST",{"email":"hr@demo.skillgap.ai","password":"Demo@123"})["token"]
emps=call("/api/v1/employees",tok=tok); assert len(emps)==6
dash=call("/api/v1/dashboard/overview",tok=tok)
print("PASS — health, login, 6 employees, dashboard avg alignment", dash["avg_alignment"], "%")
PY
kill "$(cat /tmp/skillgap.pid)" 2>/dev/null || true
echo "Run:  cd backend && .venv/bin/uvicorn app.main:app --port 8000   (serves API + built UI at http://localhost:8000)"
echo "Dev UI: cd frontend && npm run dev   (http://localhost:5173)"
echo "Demo logins (password Demo@123): admin@ / hr@ / manager@ / employee@ / super@ demo.skillgap.ai"
