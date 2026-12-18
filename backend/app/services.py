"""SkillGap AI services: taxonomy, extraction, deterministic gap scoring,
learning-plan generation, seed data. Numbers are always deterministic code;
LLMs (via agents.py) only interpret evidence and write explanations."""
import json
import re

LEVEL_NAMES = {1: "Beginner", 2: "Basic", 3: "Intermediate", 4: "Advanced", 5: "Expert"}
DEFAULT_LEVELS = [
    (1, "Beginner", "Understands fundamental concepts."),
    (2, "Basic", "Can complete simple tasks with guidance."),
    (3, "Intermediate", "Can independently complete standard tasks."),
    (4, "Advanced", "Can solve complex problems and guide others."),
    (5, "Expert", "Deep expertise; can establish best practices."),
]

TAXONOMY = {
    "Python": ("Programming", ["python", "python scripting", "python development"]),
    "JavaScript": ("Programming", ["javascript", "js"]),
    "TypeScript": ("Programming", ["typescript"]),
    "React": ("Frontend", ["react"]),
    "Next.js": ("Frontend", ["next.js", "nextjs"]),
    "Node.js": ("Backend", ["node.js", "nodejs", "express"]),
    "FastAPI": ("Backend", ["fastapi"]),
    "REST APIs": ("Backend", ["rest api", "rest apis", "api design"]),
    "SQL": ("Databases", ["sql"]),
    "PostgreSQL": ("Databases", ["postgresql", "postgres", "pgvector"]),
    "MongoDB": ("Databases", ["mongodb", "mongo"]),
    "Redis": ("Databases", ["redis"]),
    "Apache Spark": ("Data Engineering", ["apache spark", "spark"]),
    "ETL Pipelines": ("Data Engineering", ["etl", "data pipeline", "data pipelines"]),
    "Data Warehousing": ("Data Engineering", ["data warehouse", "data warehousing", "snowflake", "bigquery"]),
    "Cloud Platforms": ("Cloud", ["aws", "azure", "gcp", "cloud"]),
    "Docker": ("DevOps", ["docker", "kubernetes", "ci/cd", "github actions"]),
    "LLM APIs": ("AI/ML", ["llm api", "llm apis", "openai", "groq", "gemini", "claude", "prompt engineering"]),
    "AI Agents": ("AI/ML", ["ai agent", "ai agents", "agents", "tool calling", "langgraph"]),
    "RAG": ("AI/ML", ["rag", "retrieval", "embeddings", "vector search"]),
    "Machine Learning": ("AI/ML", ["machine learning", "ml model", "scikit", "tensorflow", "pytorch"]),
    "Workflow Automation": ("Automation", ["workflow automation", "automation agent", "webhook", "queues"]),
    "Communication": ("Soft Skills", ["communication", "stakeholder", "presentation"]),
    "Leadership": ("Soft Skills", ["led a team", "mentored", "leadership"]),
    "Power BI": ("Data Analytics", ["power bi", "dashboarding", "tableau"]),
}

ROLE_TEMPLATES = {
    "data_engineer": {"name": "Data Engineer", "description": "Builds data pipelines and warehouses.",
        "competencies": [("Python",4,3,True,3),("SQL",4,3,True,3),("Apache Spark",3,2,True,2),
                          ("ETL Pipelines",4,2,True,3),("Data Warehousing",3,2,False,2),
                          ("Cloud Platforms",3,1,False,2),("Communication",3,1,False,2)]},
    "ai_builder": {"name": "AI Builder", "description": "Builds LLM products, agents and RAG systems 0-to-1.",
        "competencies": [("Python",4,3,True,3),("React",3,2,True,2),("LLM APIs",4,3,True,3),
                          ("AI Agents",3,2,True,2),("RAG",3,2,True,2),("PostgreSQL",3,1,False,2),
                          ("Workflow Automation",3,1,False,2),("Communication",3,1,False,2)]},
    "frontend_developer": {"name": "Frontend Developer", "description": "Builds web interfaces.",
        "competencies": [("React",4,3,True,3),("TypeScript",4,2,True,3),("JavaScript",4,2,True,3),
                          ("Next.js",3,1,False,2),("REST APIs",3,1,False,2),("Communication",3,1,False,2)]},
    "backend_developer": {"name": "Backend Developer", "description": "Builds APIs and services.",
        "competencies": [("Python",4,3,True,3),("FastAPI",3,2,True,2),("PostgreSQL",4,2,True,3),
                          ("REST APIs",4,2,True,3),("Redis",3,1,False,2),("Docker",3,1,False,2)]},
    "data_analyst": {"name": "Data Analyst", "description": "Analyses data and builds dashboards.",
        "competencies": [("SQL",4,3,True,3),("Power BI",4,2,True,3),("Python",3,2,False,2),
                          ("Communication",3,1,False,2),("Data Warehousing",2,1,False,1)]},
}

SEED_EMPLOYEES = [
    ("Priya Sharma","priya@demo.example","Engineering","Senior AI Engineer","AI Builder",4,
     "Priya Sharma — Full-stack AI engineer, 4 years. Expert in Python with FastAPI, built an ATS screening tool ranking resumes with embeddings and pgvector vector search (RAG). Shipped React and TypeScript dashboards. Advanced LLM APIs work: integrated OpenAI and Groq with structured outputs and prompt engineering. Built AI agents with tool calling for onboarding workflow automation. PostgreSQL and SQL daily, Redis queues, Docker with GitHub Actions CI/CD. Strong communication with HR stakeholders; mentored two juniors."),
    ("Rohan Mehta","rohan@demo.example","Engineering","Backend Developer","AI Builder",2,
     "Rohan Mehta — Backend developer, 2 years. Python and FastAPI microservices for fintech; PostgreSQL, SQL optimisation, Redis caching. Built LLM features using the OpenAI API: document summarisation and a support chatbot with prompt engineering. Some React experience from internal tools. Docker and Git daily. Interested in AI agents, but no RAG production experience yet."),
    ("Sneha Kulkarni","sneha@demo.example","Product","Frontend Developer","AI Builder",4,
     "Sneha Kulkarni — Frontend developer, 4 years. Expert in React, TypeScript and Next.js; built recruiter dashboards and analytics charts. Node.js APIs with PostgreSQL. Integrated a Gemini LLM API for interview question generation. Strong communication and stakeholder presentation skills. Limited Python; no vector search or RAG experience so far."),
    ("Arjun Patel","arjun@demo.example","Data","Senior Data Engineer","Data Engineer",5,
     "Arjun Patel — Data engineer, 5 years. Advanced Python and SQL. Built ETL pipelines processing 2TB daily with Apache Spark and Airflow-style scheduling. Data warehousing on Snowflake, cloud platforms AWS. Dockerised jobs with CI/CD. Led a team of three; strong communication with business stakeholders."),
    ("Kavita Singh","kavita@demo.example","Data","Data Analyst","Data Engineer",3,
     "Kavita Singh — Data analyst, 3 years. Advanced SQL and Power BI dashboarding. Python scripting for data cleaning, some ETL pipelines in scheduled scripts. Basic cloud exposure on Azure. Machine learning coursework with scikit-learn. Good communication skills. No Apache Spark experience yet."),
    ("Vikram Rao","vikram@demo.example","Data","Junior Analyst","Data Engineer",1,
     "Vikram Rao — Junior analyst, 1 year. Basic SQL queries and Excel reporting. Familiar with Python basics from a bootcamp. Some Power BI dashboards. Learning cloud fundamentals. Communication skills developing."),
]

STRONG = ["expert", "advanced", "led ", "architected", "5 years", "4 years"]
MID = ["strong", "proficient", "built", "shipped", "daily", "3 years", "2 years"]
WEAK = ["some ", "basic", "familiar", "limited", "learning", "coursework", "exposure"]
NEG = ["no ", "not ", "never", "without"]


def normalize_skill(name, taxonomy=None):
    """Map a name/alias to canonical skill name, or None."""
    tax = taxonomy or TAXONOMY
    low = (name or "").strip().lower()
    for canonical, (_cat, aliases) in tax.items():
        if low == canonical.lower() or low in [a.lower() for a in aliases]:
            return canonical
    return None


def extract_local(resume, taxonomy=None):
    """Labelled local reader: taxonomy + evidence matching. Claimed only."""
    tax = taxonomy or TAXONOMY
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", resume or "") if s.strip()]
    results = []
    for skill, (category, aliases) in tax.items():
        best = None
        for sent in sentences:
            low = sent.lower()
            for alias in aliases:
                if re.search(r"\b" + re.escape(alias) + r"\b", low):
                    idx = low.find(alias)
                    # A negated mention ("no RAG experience") is not evidence
                    # of the skill — skip it (matches the agent extractor)
                    # instead of creating a level-1 claimed skill for review.
                    if any(n in low[max(0, idx - 30):idx] for n in NEG):
                        break  # negated in this sentence; try next sentence
                    if any(w in low for w in WEAK): level, conf = 2, 0.7
                    elif any(w in low for w in STRONG): level, conf = 4, 0.9
                    elif any(w in low for w in MID): level, conf = 3, 0.85
                    else: level, conf = 3, 0.75
                    cand = {"skill_name": skill, "category": category, "claimed_level": level,
                            "evidence": sent, "confidence": conf, "tier": "mentioned"}
                    if best is None or conf > best["confidence"]:
                        best = cand
                    break
        if best:
            results.append(best)
    results.sort(key=lambda r: -r["confidence"])
    return results


def score_gaps(required, verified, claimed, employee_name="This employee", role_name="the role"):
    """Deterministic gap scoring (PRD s7).
    required: [{skill_name, required_level, weight, mandatory, min_level}]
    verified/claimed: {skill_name: level}
    Partial credit: requirement met = full weight; verified 1 below = half;
    claimed-only (unverified) at/above required = half. Documented in UI/README.
    Returns (items, alignment_score)."""
    items, earned, total = [], 0.0, 0.0
    def _lvl(v):
        # Clamp legacy/out-of-range stored levels so a bad row can never
        # crash scoring (LEVEL_NAMES KeyError) or inflate alignment.
        try: return max(1, min(5, int(v))) if v is not None else None
        except (TypeError, ValueError): return None
    for req in required:
        name = req["skill_name"]
        req_level = _lvl(req.get("required_level")) or 3
        try: weight = float(req.get("weight", 1))
        except (TypeError, ValueError): weight = 1.0
        if weight <= 0: weight = 1.0
        total += weight
        ver, clm = _lvl(verified.get(name)), _lvl(claimed.get(name))
        if ver is not None and ver >= req_level:
            state, gap, credit = "no_gap", 0, weight
            expl = f"{employee_name} meets the {name} requirement for {role_name} ({LEVEL_NAMES[req_level]})."
        elif ver is not None:
            gap = max(0, req_level - ver)
            state = "confirmed_gap"
            credit = weight * 0.5 if gap == 1 else 0.0
            expl = (f"{employee_name} needs {name} at {LEVEL_NAMES[req_level]} for {role_name}; "
                    f"confirmed level is {LEVEL_NAMES[ver]} — a gap of {gap} level(s). Training or a project assignment can close this.")
        elif clm is not None:
            gap = max(0, req_level - clm)
            state = "potential_gap"
            credit = weight * 0.5 if clm >= req_level else weight * 0.25
            expl = (f"{employee_name}'s documents mention {name} around {LEVEL_NAMES[clm]} level, but this is not confirmed yet. "
                    f"Please review the evidence or run a short assessment before treating it as a gap.")
        else:
            gap, state, credit = req_level, "insufficient_evidence", 0.0
            expl = (f"We have no information about {employee_name}'s {name} yet — that means unknown, not lacking. "
                    f"{role_name} needs {LEVEL_NAMES[req_level]}; consider an assessment or asking for project evidence.")
        earned += credit
        items.append({"skill_name": name, "required_level": req_level,
                      "required_level_name": LEVEL_NAMES[req_level],
                      "verified_level": ver, "claimed_level": clm, "gap": gap,
                      "state": state, "weight": weight,
                      "mandatory": bool(req.get("mandatory")), "explanation": expl})
    # No requirements = not scored (0 + "unknown" upstream), never a
    # free 100% "ready" for an employee with no role assigned.
    alignment = round(100.0 * earned / total, 1) if total else 0.0
    return items, alignment


def traffic_light(alignment, pending):
    """Readiness bands shown in the UI (How It Works): ready >=80,
    small gaps 55-79, needs training <55. A sub-55 score that is still
    waiting on evidence review is "unknown", not a confirmed verdict."""
    if alignment >= 80: return "ready"
    if alignment >= 55: return "small_gaps"
    return "unknown" if pending else "needs_training"


PHASES = [
    ("Learn", "Internal module: {s} Foundations", "Understand the core concepts of {s}.",
     "Complete the module and pass its knowledge check.", "Knowledge check score >= 80%."),
    ("Practice", "Internal lab: {s} guided exercises", "Apply {s} on guided, realistic exercises.",
     "Finish all lab exercises.", "Lab exercises reviewed by mentor."),
    ("Project", "Internal project: small {s} deliverable for your team",
     "Use {s} on a real team deliverable.", "Ship the deliverable and share evidence.",
     "Manager reviews the deliverable against the rubric."),
    ("Reassess", "Internal assessment: {s} level check",
     "Prove the new {s} level with an assessment.", "Complete the assessment.",
     "Assessment score maps to the required level; gap recalculated automatically."),
]


def generate_learning_items(gap_items, catalog=None):
    """catalog: [{title, skill_name, duration, difficulty}] internal resources only."""
    catalog = catalog or []
    items = []
    for g in gap_items:
        if g["state"] == "no_gap":
            continue
        s = g["skill_name"]
        res = next((c for c in catalog if c.get("skill_name") == s), None)
        for phase, title_t, obj_t, completion, assessment in PHASES:
            items.append({
                "skill_name": s, "phase": phase,
                "title": title_t.format(s=s),
                "objective": obj_t.format(s=s),
                "resource_title": (res or {}).get("title", title_t.format(s=s)),
                "estimated_duration": (res or {}).get("duration", "1-2 weeks"),
                "difficulty": (res or {}).get("difficulty", "Intermediate"),
                "assignment": f"Work on {s}: {obj_t.format(s=s)}",
                "completion_criteria": completion,
                "assessment_criteria": assessment,
                "status": "not_started"})
    return items


def chunk_text(text, size=1200):
    text = (text or "").strip()
    return [text[i:i + size] for i in range(0, len(text), size)] or []
