# SkillGap AI — Know Your Workforce. Identify the Gaps. Build the Skills.

Complete workforce skill-intelligence SaaS per PRD: evidence-backed skill
extraction, human review, deterministic gap analysis, learning plans,
assessments, LangGraph agents, MCP integrations, HR-friendly UI.

## Run (Ubuntu)
```bash
bash setup_and_check.sh          # installs, runs tests, builds UI, smoke-tests, prints PASS
cd backend && .venv/bin/uvicorn app.main:app --port 8000   # API + UI: http://localhost:8000
# or dev UI: cd frontend && npm run dev                    # http://localhost:5173
```
Docker: `docker build -t skillgap-ai . && docker run -p 8000:8000 skillgap-ai`
Render: use `render.yaml`. Full guide: DEPLOY.md. Env vars: `.env.example`.

## Demo accounts (password `Demo@123`)
| Role | Email |
|---|---|
| Super admin | super@demo.skillgap.ai |
| Org admin | admin@demo.skillgap.ai |
| HR manager | hr@demo.skillgap.ai |
| Department manager | manager@demo.skillgap.ai |
| Employee | employee@demo.skillgap.ai |

Seeded: Demo Company, 6 employees (Priya/Arjun ready; Kavita/Vikram pending
review for live demo), Data Engineer + AI Builder frameworks, ~25-skill
taxonomy, learning catalog, Python assessment.

## 5-minute demo
1. Team Overview — ready count, pending reviews, traffic lights, biggest gaps (with denominators).
2. People → Kavita — skills found with evidence quotes; Confirm/Reject live; or Run agent workflow and approve at the review pause.
3. Skill Gaps — plain-HR explanations; "no information yet" ≠ lacking; heatmap.
4. Training Plans — generate from gaps, approve, tick progress.
5. Assessments — assign Python check, submit, score + human-review flag, gaps recalculate.
6. Integrations — live MCP tool discovery; honest Not-configured status without credentials.
7. How It Works — architecture, agents, MCP, scoring formula, honesty rules.

## Phase report (PRD s19)
- **P1 Foundation** ✅ bcrypt+JWT auth, org creation, invitations+accept, 5-role
  RBAC backend-enforced, tenant isolation + cross-tenant tests, Alembic, Docker/Render.
  Email verify/reset token flows implemented; SMTP via env, dev mode labelled.
- **P2 Employees+Documents** ✅ CRUD/search/filter/archive, CSV/XLSX import with
  preview + per-row errors, CSV export; PDF/DOCX/TXT/CSV/XLSX upload, MIME/size
  validation, PyMuPDF/python-docx extraction, chunking, status pipeline. OCR: labelled optional interface.
- **P3 Skill Intelligence** ✅ taxonomy CRUD/aliases/categories, configurable
  5-level framework, LangGraph Skill Intelligence Agent (LLM structured output,
  Pydantic-validated), evidence/confidence/tiers, review workflow, profiles.
- **P4 Competency Framework** ✅ roles CRUD/clone, competencies (level/weight/
  mandatory/min), template library (5 roles), version history.
- **P5 Gap Analysis** ✅ LangGraph Gap Agent, deterministic scoring, 4 states,
  explanations, heatmap/distributions/trends/denominators, DB-only dashboard.
- **P6 Learning** ✅ resource catalog, LangGraph Learning Strategy Agent, phased
  plans with milestones/assignments/criteria, approval, progress tracking.
- **P7 MCP** ✅ official SDK client manager (discovery/validation/permissions/
  logging/health), 4 custom servers (Drive/Sheets/Calendar/Slack, 11 tools)
  backed by official APIs; Integrations UI with live discovery.
- **P8 Assessments+Monitoring** ✅ MCQ+scenario, assign/auto-score, rubric +
  human-review flag, evidence update + gap recalculation, history preserved;
  triggers on document/assessment/milestone/framework change + notifications.
- **P9 Production** ✅ notifications, 6 report types CSV+PDF (date/sources/
  limitations stated), audit logs, rate limiting, security headers/CORS,
  21 tests, GitHub Actions CI, docs/ (architecture, database+ER, api,
  agent-workflows, mcp-integrations, deployment).

## Honest limitations
- Live LLM/Google/Slack/SMTP need your credentials (env vars in .env.example);
  without them status shows **Not configured** — success is never faked.
  `SKILLGAP_MOCK_LLM=1` is a labelled test fixture, not a product feature.
- SQLite default for instant demo; PostgreSQL via DATABASE_URL for production.
- Redis/Celery in compose `full` profile; labelled in-process job fallback otherwise.
- Docker build follows the verified production serve path (frontend build →
  FastAPI static+API); verify `docker build` on your machine/CI.
- Alignment score is a development-planning aid, never a hiring/firing decision.

## Tests
`cd backend && SKILLGAP_MOCK_LLM=1 .venv/bin/python -m pytest tests/ -q`
(unit: normalization/scoring/gap/extraction; integration: RBAC, cross-tenant
denial, MVP loop, import errors, document pipeline, agent interrupt/resume,
MCP stdio discovery + not-configured behaviour.)
