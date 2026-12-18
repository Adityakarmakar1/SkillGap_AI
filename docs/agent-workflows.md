# Agent workflows (LangGraph)
Workforce Orchestrator graph: skill_intelligence -> evidence_review
(interrupt: human approval) -> gap_analysis -> learning_strategy; conditional
route to manual_review when extraction finds <2 skills. MemorySaver
checkpointing keyed by workflow_id; resume via POST /agent-runs/{id}/resume.
Skill Intelligence: LLM structured output, Pydantic-validated, evidence quotes,
confidence, tier=mentioned. Gap Analysis: deterministic scoring
(gap=max(0,required-verified); alignment=earned/total weight; met=full,
1-below=half, claimed-only=half/quarter) + plain-HR explanations. Learning
Strategy: catalog-constrained phased plans, no invented URLs. Providers via
env GROQ/OPENAI/GEMINI; SKILLGAP_MOCK_LLM=1 is a labelled test fixture only.
Without a key the workflow reports llm_not_configured; the labelled local
reader remains available for extraction and says so in the UI.
