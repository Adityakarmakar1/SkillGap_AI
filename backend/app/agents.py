"""SkillGap AI — LangGraph multi-agent workflow layer.

Graph (human-in-the-loop, checkpointed in-process with MemorySaver):

    skill_intelligence ──(<2 skills)──> manual_review ──> END
          │
          └──(>=2 skills)──> evidence_review [interrupt(): HR approval]
                                  -> gap_analysis (deterministic scoring)
                                  -> learning_strategy -> END

Honesty rules:
- Extraction only ever produces *claimed* skills (tier="mentioned").
  A skill becomes "verified" only when a human approves it on resume.
- Gap math is deterministic code (`score_gaps`), never an LLM.
- Missing evidence is "insufficient_evidence" (unknown), never "lacks skill".
- No LLM key configured -> status "llm_not_configured"; nothing is faked.
  A deterministic mock LLM exists ONLY for tests, opted into explicitly via
  llm_config={"mock": True} or env SKILLGAP_MOCK_LLM=1, and is always
  labelled engine="mock-llm (test fixture)".

LLM providers (OpenAI-compatible chat completions over httpx), in order:
  GROQ_API_KEY   -> https://api.groq.com/openai/v1, openai/gpt-oss-120b
  OPENAI_API_KEY -> https://api.openai.com/v1,      gpt-4o-mini
  GEMINI_API_KEY -> https://generativelanguage.googleapis.com/v1beta/openai,
                    gemini-2.0-flash
LLM_MODEL env (or llm_config["model"]) overrides the model for any provider.
llm_config may also carry {"provider", "base_url", "api_key", "catalog"}.
"""
from __future__ import annotations

import json
import os
import re
import threading
import uuid
from typing import Any, TypedDict

from pydantic import BaseModel, Field, field_validator

try:  # LangGraph is the real engine; fallback keeps the app importable.
    from langgraph.checkpoint.memory import MemorySaver
    from langgraph.graph import END, START, StateGraph
    from langgraph.types import Command, interrupt

    _HAS_LANGGRAPH = True
except Exception:  # pragma: no cover - exercised only without the dep
    _HAS_LANGGRAPH = False

MOCK_ENGINE = "mock-llm (test fixture)"
NO_LLM_ENGINE = "none (no LLM configured)"

_PROVIDERS = {
    "groq": ("GROQ_API_KEY", "https://api.groq.com/openai/v1", "openai/gpt-oss-120b"),
    "openai": ("OPENAI_API_KEY", "https://api.openai.com/v1", "gpt-4o-mini"),
    "gemini": (
        "GEMINI_API_KEY",
        "https://generativelanguage.googleapis.com/v1beta/openai",
        "gemini-2.0-flash",
    ),
}

# Used only when the caller passes an empty taxonomy (mock matching + prompt).
_DEFAULT_TAXONOMY = [
    {"skill_name": "Python", "category": "Programming", "aliases": ["python"]},
    {"skill_name": "JavaScript", "category": "Programming", "aliases": ["javascript"]},
    {"skill_name": "TypeScript", "category": "Programming", "aliases": ["typescript"]},
    {"skill_name": "React", "category": "Frontend", "aliases": ["react"]},
    {"skill_name": "Next.js", "category": "Frontend", "aliases": ["next.js", "nextjs"]},
    {"skill_name": "Node.js", "category": "Backend", "aliases": ["node.js", "nodejs"]},
    {"skill_name": "FastAPI", "category": "Backend", "aliases": ["fastapi"]},
    {"skill_name": "REST APIs", "category": "Backend", "aliases": ["rest api", "rest apis"]},
    {"skill_name": "SQL", "category": "Databases", "aliases": ["sql"]},
    {"skill_name": "PostgreSQL", "category": "Databases", "aliases": ["postgresql", "postgres"]},
    {"skill_name": "Docker", "category": "DevOps", "aliases": ["docker"]},
    {"skill_name": "LLM APIs", "category": "AI/ML", "aliases": ["llm api", "llm apis", "openai", "groq", "gemini"]},
    {"skill_name": "AI Agents", "category": "AI/ML", "aliases": ["ai agent", "ai agents", "langgraph", "tool calling"]},
    {"skill_name": "RAG", "category": "AI/ML", "aliases": ["rag", "retrieval", "embeddings", "vector search"]},
    {"skill_name": "Machine Learning", "category": "AI/ML", "aliases": ["machine learning", "scikit", "pytorch", "tensorflow"]},
    {"skill_name": "Apache Spark", "category": "Data Engineering", "aliases": ["apache spark", "spark"]},
    {"skill_name": "ETL Pipelines", "category": "Data Engineering", "aliases": ["etl", "data pipeline", "data pipelines"]},
    {"skill_name": "Communication", "category": "Soft Skills", "aliases": ["communication", "stakeholder"]},
]


# --------------------------------------------------------------------- schemas
class ExtractedSkillSchema(BaseModel):
    """One skill claim extracted from a resume. Never a verified skill."""

    skill_name: str
    category: str = "General"
    claimed_level: int = Field(ge=1, le=5)
    evidence: str = ""
    confidence: float = Field(ge=0.0, le=1.0)
    tier: str = "mentioned"

    @field_validator("skill_name", mode="before")
    @classmethod
    def _name_from_alias(cls, v: Any) -> Any:
        return v.strip() if isinstance(v, str) else v

    @field_validator("claimed_level", mode="before")
    @classmethod
    def _clamp_level(cls, v: Any) -> Any:
        try:
            return max(1, min(5, int(round(float(v)))))
        except (TypeError, ValueError):
            return v

    @field_validator("confidence", mode="before")
    @classmethod
    def _clamp_conf(cls, v: Any) -> Any:
        try:
            return max(0.0, min(1.0, float(v)))
        except (TypeError, ValueError):
            return v


class ExtractionResult(BaseModel):
    skills: list[ExtractedSkillSchema] = []


# --------------------------------------------------------------------- helpers
def _skill_name(item: dict) -> str:
    return str(item.get("skill_name") or item.get("skill") or item.get("name") or "").strip()


def _norm_taxonomy(taxonomy: list[dict] | None) -> list[dict]:
    out = []
    for t in taxonomy or []:
        if isinstance(t, str):
            out.append({"skill_name": t, "category": "General", "aliases": [t.lower()]})
            continue
        name = _skill_name(t)
        if not name:
            continue
        aliases = t.get("aliases") or [name.lower()]
        out.append(
            {
                "skill_name": name,
                "category": t.get("category") or "General",
                "aliases": [str(a).lower() for a in aliases],
            }
        )
    return out or [dict(t) for t in _DEFAULT_TAXONOMY]


def _mock_enabled(llm_config: dict | None) -> bool:
    if llm_config and llm_config.get("mock"):
        return True
    return os.environ.get("SKILLGAP_MOCK_LLM") == "1"


def _resolve_llm(llm_config: dict | None) -> dict | None:
    """Return {provider, api_key, base_url, model} or None if unconfigured."""
    cfg = llm_config or {}
    if cfg.get("api_key") and cfg.get("base_url"):
        return {
            "provider": cfg.get("provider") or "custom",
            "api_key": cfg["api_key"],
            "base_url": str(cfg["base_url"]).rstrip("/"),
            "model": cfg.get("model") or os.environ.get("LLM_MODEL") or "gpt-4o-mini",
        }
    order = [cfg["provider"]] if cfg.get("provider") in _PROVIDERS else list(_PROVIDERS)
    for provider in order:
        env_var, base_url, default_model = _PROVIDERS[provider]
        key = cfg.get("api_key") or os.environ.get(env_var)
        if key:
            return {
                "provider": provider,
                "api_key": key,
                "base_url": str(cfg.get("base_url") or base_url).rstrip("/"),
                "model": cfg.get("model") or os.environ.get("LLM_MODEL") or default_model,
            }
    return None


_STRONG = ["expert", "advanced", "led ", "architected", "5 years", "4 years"]
_MID = ["strong", "proficient", "built", "shipped", "daily", "3 years", "2 years"]
_WEAK = ["some ", "basic", "familiar", "limited", "learning", "coursework", "exposure"]
_NEG = ["no ", "not ", "never", "without", "no experience"]


def _mock_extract(resume_text: str, taxonomy: list[dict]) -> list[dict]:
    """Deterministic test-fixture extraction (taxonomy + evidence matching).

    This is NOT an LLM and is only reachable via explicit mock opt-in.
    """
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", resume_text or "") if s.strip()]
    results: list[dict] = []
    for entry in taxonomy:
        best = None
        for sent in sentences:
            low = sent.lower()
            for alias in entry["aliases"]:
                if not re.search(r"\b" + re.escape(alias) + r"\b", low):
                    continue
                idx = low.find(alias)
                window = low[max(0, idx - 30):idx]
                if any(n in window for n in _NEG):
                    continue  # "no RAG experience" is not evidence of RAG
                if any(w in low for w in _WEAK):
                    level, conf = 2, 0.7
                elif any(w in low for w in _STRONG):
                    level, conf = 4, 0.9
                elif any(w in low for w in _MID):
                    level, conf = 3, 0.85
                else:
                    level, conf = 3, 0.75
                cand = {
                    "skill_name": entry["skill_name"],
                    "skill": entry["skill_name"],
                    "category": entry["category"],
                    "claimed_level": level,
                    "evidence": sent,
                    "confidence": conf,
                    "tier": "mentioned",
                }
                if best is None or conf > best["confidence"]:
                    best = cand
                break
        if best:
            results.append(best)
    results.sort(key=lambda r: -r["confidence"])
    return results


def _llm_extract(resume_text: str, taxonomy: list[dict], llm: dict) -> list[dict]:
    """Real LLM extraction: structured JSON, Pydantic-validated, taxonomy-bound."""
    import httpx

    names = [t["skill_name"] for t in taxonomy]
    by_lower = {t["skill_name"].lower(): t for t in taxonomy}
    system = (
        "You extract skill claims from a resume for HR review. "
        "Only use skills from this taxonomy: " + ", ".join(names) + ". "
        "For each skill with real evidence in the resume, return claimed_level "
        "1-5 (1=basic, 3=proficient, 5=expert), the exact evidence sentence, "
        "and confidence 0-1. Do not invent skills or evidence. A negated "
        "mention ('no X experience') is not evidence. Respond with JSON only: "
        '{"skills":[{"skill_name":str,"category":str,"claimed_level":int,'
        '"evidence":str,"confidence":float}]}'
    )
    payload: dict[str, Any] = {
        "model": llm["model"],
        "temperature": 0,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user", "content": "Resume:\n" + (resume_text or "")[:12000]},
        ],
        "response_format": {"type": "json_object"},
    }
    url = llm["base_url"] + "/chat/completions"
    headers = {"Authorization": f"Bearer {llm['api_key']}"}
    resp = httpx.post(url, json=payload, headers=headers, timeout=60)
    if resp.status_code == 400:  # some OpenAI-compat endpoints reject response_format
        payload.pop("response_format", None)
        resp = httpx.post(url, json=payload, headers=headers, timeout=60)
    resp.raise_for_status()
    content = resp.json()["choices"][0]["message"]["content"]
    content = re.sub(r"^```(?:json)?|```$", "", content.strip(), flags=re.MULTILINE).strip()
    parsed = ExtractionResult.model_validate(json.loads(content))
    out, seen = [], set()
    for s in parsed.skills:
        entry = by_lower.get(s.skill_name.lower())
        if entry is None or entry["skill_name"] in seen:
            continue  # drop hallucinations outside the taxonomy
        seen.add(entry["skill_name"])
        out.append(
            {
                "skill_name": entry["skill_name"],
                "skill": entry["skill_name"],
                "category": entry["category"] or s.category,
                "claimed_level": s.claimed_level,
                "evidence": s.evidence,
                "confidence": s.confidence,
                "tier": "mentioned",
            }
        )
    out.sort(key=lambda r: -r["confidence"])
    return out


def extract_skills_llm(
    resume_text: str,
    taxonomy: list[dict],
    llm_config: dict | None = None,
) -> tuple[list[dict], str]:
    """Extract claimed skills. Returns (skills, engine_label).

    No key and no mock opt-in -> ([], "none (no LLM configured)").
    Real-LLM failures raise RuntimeError (callers decide the fallback).
    """
    tax = _norm_taxonomy(taxonomy)
    if _mock_enabled(llm_config):
        return _mock_extract(resume_text, tax), MOCK_ENGINE
    llm = _resolve_llm(llm_config)
    if llm is None:
        return [], NO_LLM_ENGINE
    try:
        skills = _llm_extract(resume_text, tax, llm)
    except Exception as exc:  # network / HTTP / invalid structured output
        raise RuntimeError(f"LLM extraction failed ({llm['provider']}): {exc}") from exc
    return skills, f"llm:{llm['provider']}:{llm['model']}"


# ----------------------------------------------------------------- gap scoring
def _level_of(value: Any) -> int | None:
    if value is None:
        return None
    if isinstance(value, dict):
        value = (
            value.get("verified_level")
            or value.get("claimed_level")
            or value.get("level")
        )
        if value is None:
            return None
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def score_gaps(
    required: list[dict],
    verified: dict,
    claimed: dict,
) -> tuple[list[dict], float]:
    """Deterministic gap scoring. Pure function, no LLM, no I/O.

    required: [{skill_name|skill, required_level|required, weight, mandatory}]
    verified: {skill_name: level}  (HR-approved only)
    claimed:  {skill_name: level}  (resume claims, unverified)

    Alignment = 100 * earned_weight / total_weight, where per competency:
      verified meets/exceeds required -> full weight, state no_gap
      verified exactly 1 level below  -> half weight, state confirmed_gap
      verified 2+ levels below        -> 0,           state confirmed_gap
      claimed-only, claim >= required -> half weight, state potential_gap
      claimed-only, claim <  required -> 0,           state potential_gap
      no evidence at all              -> 0,           state insufficient_evidence
    gap = max(0, required - verified); None when there is no verified level
    (a claim is not a measurement, and missing evidence means "unknown",
    never "the person lacks this skill").
    """
    def _clamp(v):
        return max(1, min(5, v)) if v is not None else None
    vmap = {str(k).lower(): _clamp(_level_of(v)) for k, v in (verified or {}).items()}
    cmap = {str(k).lower(): _clamp(_level_of(v)) for k, v in (claimed or {}).items()}
    items: list[dict] = []
    total_w = 0.0
    earned = 0.0
    for req in required or []:
        skill = _skill_name(req)
        if not skill:
            continue
        required_level = max(1, min(5, int(
            req.get("required_level") or req.get("required") or req.get("level") or 3
        )))
        try:
            weight = float(req.get("weight") or 1)
        except (TypeError, ValueError):
            weight = 1.0
        if weight <= 0:
            weight = 1.0
        mandatory = bool(req.get("mandatory"))
        v = vmap.get(skill.lower())
        c = cmap.get(skill.lower())
        if v is not None and v >= required_level:
            state, credit, gap = "no_gap", weight, 0
            expl = (
                f"Verified level {v} meets the required level {required_level} "
                f"for {skill}. No action needed."
            )
        elif v is not None:
            gap = max(0, required_level - v)
            state = "confirmed_gap"
            credit = weight * 0.5 if gap == 1 else 0.0
            expl = (
                f"Verified level {v} is {gap} level(s) below the required "
                f"level {required_level} for {skill}."
                + (" Half credit: only one level below." if gap == 1 else "")
                + " A learning plan is recommended."
            )
        elif c is not None:
            gap = None
            state = "potential_gap"
            credit = weight * 0.5 if c >= required_level else 0.0
            expl = (
                f"{skill} is claimed at level {c} from resume evidence but has "
                f"not been HR-verified yet (required level {required_level}). "
                "Review or assess before counting it as met."
                + (" Half credit while unverified." if credit else "")
            )
        else:
            gap = None
            state = "insufficient_evidence"
            credit = 0.0
            expl = (
                f"No evidence found for {skill} (required level {required_level}). "
                "This means unknown, not absent — assess before concluding "
                "there is a gap."
            )
        total_w += weight
        earned += credit
        items.append(
            {
                "skill_name": skill,
                "skill": skill,
                "required_level": required_level,
                "required": required_level,
                "weight": weight,
                "mandatory": mandatory,
                "verified_level": v,
                "claimed_level": c,
                "gap": gap,
                "state": state,
                "earned_weight": credit,
                "explanation": expl,
            }
        )
    alignment = round(100.0 * earned / total_w, 1) if total_w else 0.0
    return items, alignment


# --------------------------------------------------------------- learning plan
_PHASES = ["Learn", "Practice", "Project", "Reassess"]
_PHASE_WEEKS = [2, 2, 3, 1]
_PHASE_TITLES = {
    "Learn": "Internal module: {s} Foundations",
    "Practice": "Internal lab: {s} guided exercises",
    "Project": "Internal project: build a small {s} deliverable for your team",
    "Reassess": "Internal assessment: {s} level check with manager review",
}


def generate_learning_items(gap_items: list[dict], catalog: list[dict]) -> list[dict]:
    """Four-phase plan (Learn/Practice/Project/Reassess) per gap skill.

    Catalog entries may be skill+phase specific
    ({skill_name, phase, title, ...}) or generic per-phase templates
    ({phase, title: "... {skill} ..."}). With no matching catalog entry an
    internal default title is used — external courses/URLs are never invented.
    """
    catalog = catalog or []
    todo = [g for g in (gap_items or []) if g.get("state") != "no_gap"]
    todo.sort(key=lambda g: (not g.get("mandatory"), -float(g.get("weight") or 1)))
    items: list[dict] = []
    for g in todo:
        skill = _skill_name(g)
        required_level = g.get("required_level") or g.get("required") or 3
        for i, phase in enumerate(_PHASES):
            match = next(
                (
                    c for c in catalog
                    if _skill_name(c).lower() == skill.lower()
                    and str(c.get("phase", "")).lower() == phase.lower()
                ),
                None,
            ) or next(
                (
                    c for c in catalog
                    if not _skill_name(c)
                    and str(c.get("phase", "")).lower() == phase.lower()
                ),
                None,
            )
            # The DB catalog (learning_resources) is skill-scoped with no
            # phase: use it as the resource for every phase instead of
            # ignoring it and persisting blank resource/duration fields.
            resource = match or next(
                (c for c in catalog if _skill_name(c).lower() == skill.lower()),
                None,
            )
            if match and match.get("title"):
                title = str(match["title"]).replace("{skill}", skill).replace("{s}", skill)
            else:
                title = _PHASE_TITLES[phase].format(s=skill)
            objective = (
                f"Move {skill} toward required level {required_level} "
                f"({str(g.get('state', '')).replace('_', ' ')})"
            )
            items.append(
                {
                    "skill_name": skill,
                    "skill": skill,
                    "phase": phase,
                    "title": title,
                    "objective": objective,
                    "resource_title": (resource or {}).get("title") or title,
                    "estimated_duration": (resource or {}).get("duration")
                        or f"{_PHASE_WEEKS[i]} week(s)",
                    "difficulty": (resource or {}).get("difficulty") or "Intermediate",
                    "assignment": f"Work on {skill}: {objective}",
                    "completion_criteria": f"Complete the {phase.lower()} step for {skill}.",
                    "assessment_criteria": "Manager/assessment review of the evidence.",
                    "estimated_weeks": _PHASE_WEEKS[i],
                    "resource_type": (resource or {}).get("resource_type") or "internal",
                    "url": (resource or {}).get("url"),
                    "state": g.get("state"),
                    # Must match the plan-item status vocabulary the API/UI
                    # use (not_started|in_progress|completed).
                    "status": "not_started",
                    "done": False,
                }
            )
    return items


# ----------------------------------------------------------------- graph state
class WorkflowState(TypedDict, total=False):
    workflow_id: str
    employee_id: int
    resume_text: str
    role_name: str
    required_competencies: list[dict]
    taxonomy: list[dict]
    llm_config: dict | None
    catalog: list[dict]
    extracted_skills: list[dict]
    engine: str
    approved_skill_names: list[str]
    gap_items: list[dict] | None
    alignment_score: float | None
    learning_items: list[dict] | None
    steps: list[dict]
    status: str
    error: str | None


def _step(agent: str, label: str, status: str, detail: str) -> dict:
    return {"agent": agent, "label": label, "status": status, "detail": detail}


def _node_skill_intelligence(state: WorkflowState) -> dict:
    steps = list(state.get("steps") or [])
    try:
        skills, engine = extract_skills_llm(
            state.get("resume_text") or "",
            state.get("taxonomy") or [],
            state.get("llm_config"),
        )
    except RuntimeError as exc:
        steps.append(_step("skill_intelligence", "Skill Intelligence Agent",
                           "failed", str(exc)))
        return {"extracted_skills": [], "engine": "llm (call failed)",
                "steps": steps, "error": str(exc)}
    steps.append(_step(
        "skill_intelligence", "Skill Intelligence Agent", "completed",
        f"Extracted {len(skills)} claimed skill(s) with evidence via {engine}. "
        "Claims are unverified until HR review.",
    ))
    return {"extracted_skills": skills, "engine": engine, "steps": steps, "error": None}


def _route_after_extraction(state: WorkflowState) -> str:
    if len(state.get("extracted_skills") or []) < 2:
        return "manual_review"
    return "evidence_review"


def _node_manual_review(state: WorkflowState) -> dict:
    steps = list(state.get("steps") or [])
    n = len(state.get("extracted_skills") or [])
    steps.append(_step(
        "manual_review", "Manual Review", "completed",
        f"Only {n} skill(s) could be extracted with evidence"
        + (f" ({state['error']})" if state.get("error") else "")
        + ". Routed to manual HR review instead of guessing.",
    ))
    return {"steps": steps, "status": "needs_manual_review",
            "gap_items": None, "learning_items": None, "alignment_score": None}


def _node_evidence_review(state: WorkflowState) -> dict:
    # Human-in-the-loop: pause here until resume_skill_workflow() supplies
    # the HR-approved skill names. Code before interrupt() re-runs on resume,
    # so keep it side-effect free.
    decision = interrupt(
        {
            "type": "evidence_review",
            "message": "HR review required: approve the extracted skills whose "
                       "evidence you accept. Approved = verified at claimed level.",
            "extracted_skills": state.get("extracted_skills") or [],
        }
    )
    if isinstance(decision, dict):
        approved = decision.get("approved_skill_names") or []
    elif isinstance(decision, (list, tuple)):
        approved = list(decision)
    else:
        approved = []
    approved = [str(a) for a in approved]
    steps = list(state.get("steps") or [])
    steps.append(_step(
        "evidence_review", "Evidence Review Agent", "completed",
        f"HR approved {len(approved)} skill(s) as verified: "
        + (", ".join(approved) if approved else "none") + ".",
    ))
    return {"approved_skill_names": approved, "steps": steps}


def _gap_from_state(state: WorkflowState) -> tuple[list[dict], float]:
    extracted = state.get("extracted_skills") or []
    claimed = {s["skill_name"]: s["claimed_level"] for s in extracted}
    approved_lower = {a.lower() for a in (state.get("approved_skill_names") or [])}
    verified = {
        s["skill_name"]: s["claimed_level"]
        for s in extracted
        if s["skill_name"].lower() in approved_lower
    }
    return score_gaps(state.get("required_competencies") or [], verified, claimed)


def _node_gap_analysis(state: WorkflowState) -> dict:
    items, alignment = _gap_from_state(state)
    steps = list(state.get("steps") or [])
    counts: dict[str, int] = {}
    for it in items:
        counts[it["state"]] = counts.get(it["state"], 0) + 1
    steps.append(_step(
        "gap_analysis", "Gap Analysis Agent", "completed",
        f"Deterministic scoring vs '{state.get('role_name') or 'role'}': "
        f"alignment {alignment}% ("
        + ", ".join(f"{k.replace('_', ' ')}: {v}" for k, v in sorted(counts.items()))
        + ").",
    ))
    return {"gap_items": items, "alignment_score": alignment, "steps": steps}


def _node_learning_strategy(state: WorkflowState) -> dict:
    items = generate_learning_items(state.get("gap_items") or [], state.get("catalog") or [])
    steps = list(state.get("steps") or [])
    skills = sorted({i["skill_name"] for i in items})
    steps.append(_step(
        "learning_strategy", "Learning Strategy Agent", "completed",
        f"Built {len(items)} learning item(s) across Learn/Practice/Project/"
        f"Reassess for {len(skills)} skill(s)"
        + (f": {', '.join(skills)}." if skills else " (no gaps to address)."),
    ))
    return {"learning_items": items, "steps": steps, "status": "completed"}


_GRAPH = None
_GRAPH_LOCK = threading.Lock()
_FALLBACK_STORE: dict[str, dict] = {}


def _get_graph():
    global _GRAPH
    if _GRAPH is None:
        with _GRAPH_LOCK:
            if _GRAPH is None:
                builder = StateGraph(WorkflowState)
                builder.add_node("skill_intelligence", _node_skill_intelligence)
                builder.add_node("manual_review", _node_manual_review)
                builder.add_node("evidence_review", _node_evidence_review)
                builder.add_node("gap_analysis", _node_gap_analysis)
                builder.add_node("learning_strategy", _node_learning_strategy)
                builder.add_edge(START, "skill_intelligence")
                builder.add_conditional_edges(
                    "skill_intelligence",
                    _route_after_extraction,
                    {"manual_review": "manual_review",
                     "evidence_review": "evidence_review"},
                )
                builder.add_edge("manual_review", END)
                builder.add_edge("evidence_review", "gap_analysis")
                builder.add_edge("gap_analysis", "learning_strategy")
                builder.add_edge("learning_strategy", END)
                _GRAPH = builder.compile(checkpointer=MemorySaver())
    return _GRAPH


_STEP_TEMPLATE = [
    ("skill_intelligence", "Skill Intelligence Agent"),
    ("evidence_review", "Evidence Review Agent"),
    ("gap_analysis", "Gap Analysis Agent"),
    ("learning_strategy", "Learning Strategy Agent"),
]


def _shape_result(workflow_id: str, state: dict, status: str) -> dict:
    steps = list(state.get("steps") or [])
    present = {s["agent"] for s in steps}
    if status == "awaiting_review" and "evidence_review" not in present:
        steps.append(_step(
            "evidence_review", "Evidence Review Agent", "awaiting_review",
            "Paused for HR review: approve extracted skills to verify them, "
            "then resume the workflow.",
        ))
        present.add("evidence_review")
    for agent, label in _STEP_TEMPLATE:
        if agent not in present:
            steps.append(_step(agent, label, "pending", "Not run yet."))
    order = {a: i for i, (a, _) in enumerate(_STEP_TEMPLATE)}
    order["manual_review"] = 1.5  # type: ignore[assignment]
    steps.sort(key=lambda s: order.get(s["agent"], 99))
    return {
        "workflow_id": workflow_id,
        "employee_id": state.get("employee_id"),
        "role_name": state.get("role_name"),
        "status": status,
        "steps": steps,
        "extracted_skills": state.get("extracted_skills") or [],
        "gap_items": state.get("gap_items"),
        "alignment_score": state.get("alignment_score"),
        "learning_items": state.get("learning_items"),
        "engine": state.get("engine") or NO_LLM_ENGINE,
    }


def run_skill_workflow(
    employee_id: int,
    resume_text: str,
    role_name: str,
    required_competencies: list[dict],
    taxonomy: list[dict],
    llm_config: dict | None = None,
) -> dict:
    """Start the workflow. Pauses at evidence_review (awaiting_review),
    routes to needs_manual_review when <2 skills are extracted, or returns
    llm_not_configured when no LLM key (and no explicit mock) is available.
    """
    workflow_id = uuid.uuid4().hex
    cfg = dict(llm_config or {})
    catalog = cfg.pop("catalog", []) or []
    if not _mock_enabled(cfg) and _resolve_llm(cfg) is None:
        state = {
            "employee_id": employee_id, "role_name": role_name,
            "extracted_skills": [], "gap_items": None, "learning_items": None,
            "alignment_score": None, "engine": NO_LLM_ENGINE,
            "steps": [_step(
                "skill_intelligence", "Skill Intelligence Agent", "blocked",
                "No LLM configured. Set GROQ_API_KEY, OPENAI_API_KEY or "
                "GEMINI_API_KEY to enable extraction. Nothing was faked.",
            )],
        }
        return _shape_result(workflow_id, state, "llm_not_configured")

    initial: WorkflowState = {
        "workflow_id": workflow_id,
        "employee_id": employee_id,
        "resume_text": resume_text or "",
        "role_name": role_name,
        "required_competencies": required_competencies or [],
        "taxonomy": taxonomy or [],
        "llm_config": cfg or None,
        "catalog": catalog,
        "extracted_skills": [],
        "gap_items": None,
        "learning_items": None,
        "alignment_score": None,
        "steps": [],
        "status": "running",
        "error": None,
    }
    if not _HAS_LANGGRAPH:  # pragma: no cover - dep-missing fallback
        state = {**initial, **_node_skill_intelligence(initial)}
        if _route_after_extraction(state) == "manual_review":
            state = {**state, **_node_manual_review(state)}
            return _shape_result(workflow_id, state, "needs_manual_review")
        _FALLBACK_STORE[workflow_id] = state
        return _shape_result(workflow_id, state, "awaiting_review")

    graph = _get_graph()
    result = graph.invoke(
        initial, config={"configurable": {"thread_id": workflow_id}}
    )
    if result.get("__interrupt__"):
        return _shape_result(workflow_id, result, "awaiting_review")
    status = result.get("status") or "needs_manual_review"
    return _shape_result(workflow_id, result, status)


def resume_skill_workflow(
    workflow_id: str, approved_skill_names: list[str]
) -> dict:
    """Resume a paused workflow with HR-approved skills (verified at their
    claimed level), then run deterministic gap analysis + learning strategy.
    """
    approved = [str(a) for a in (approved_skill_names or [])]
    if not _HAS_LANGGRAPH:  # pragma: no cover - dep-missing fallback
        state = _FALLBACK_STORE.pop(workflow_id, None)
        if state is None:
            return _unknown_workflow(workflow_id)
        state = {**state, "approved_skill_names": approved}
        state["steps"] = list(state.get("steps") or []) + [_step(
            "evidence_review", "Evidence Review Agent", "completed",
            f"HR approved {len(approved)} skill(s) as verified.")]
        state = {**state, **_node_gap_analysis(state)}
        state = {**state, **_node_learning_strategy(state)}
        return _shape_result(workflow_id, state, "completed")

    graph = _get_graph()
    config = {"configurable": {"thread_id": workflow_id}}
    snapshot = graph.get_state(config)
    if not snapshot.values:
        return _unknown_workflow(workflow_id)
    result = graph.invoke(
        Command(resume={"approved_skill_names": approved}), config=config
    )
    if result.get("__interrupt__"):
        return _shape_result(workflow_id, result, "awaiting_review")
    return _shape_result(workflow_id, result, result.get("status") or "completed")


def _unknown_workflow(workflow_id: str) -> dict:
    state = {
        "extracted_skills": [], "gap_items": None, "learning_items": None,
        "alignment_score": None, "engine": NO_LLM_ENGINE,
        "steps": [_step(
            "evidence_review", "Evidence Review Agent", "failed",
            "Unknown or expired workflow_id (checkpoints are in-process "
            "MemorySaver; a server restart clears paused workflows). "
            "Re-run the workflow.",
        )],
    }
    return _shape_result(workflow_id, state, "needs_manual_review")
