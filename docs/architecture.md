# SkillGap AI — Architecture
React+TypeScript+Vite+Tailwind+Recharts frontend -> FastAPI (Pydantic, SQLAlchemy)
-> PostgreSQL via DATABASE_URL (SQLite default for instant demo) + Redis/Celery
profile with labelled in-process job fallback. LangGraph agents with
checkpointing + human-review interrupt. MCP client manager + 4 custom MCP
servers (Drive/Sheets/Calendar/Slack) over stdio. Single-image Docker deploy.
Principles: deterministic code does numbers; LLMs interpret evidence and write
explanations; agents never do CRUD; mentioned != verified; missing evidence =
unknown, never lacking; tenant isolation + RBAC enforced on backend.
## PRD s20 analysis
Missing/ambiguous in PRD: billing provider, OCR vendor, malware scanner vendor,
email provider, exact retention periods, assessment question bank ownership.
Contradictions resolved: "OpenAI API" vs multi-provider -> env-selectable
Groq/OpenAI/Gemini OpenAI-compatible; Postgres mandated vs instant demo ->
DATABASE_URL with SQLite default; every phase vs MVP acceptance -> core loop
first, breadth layered without breaking it.
Risks: LLM hallucinated skills (mitigated: evidence quotes + Pydantic schema +
human review), prompt injection via resumes (document text treated as data,
structured output only), cross-tenant leakage (org scoping + tests), unfair
scoring (no protected characteristics; score never for firing/promotion).
MVP scope = PRD s18 19-step workflow, implemented end-to-end and tested.
