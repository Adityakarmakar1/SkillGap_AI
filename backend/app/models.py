"""SkillGap AI — SQLAlchemy models (all PRD s8 tables, tenant-scoped)."""
import os
from datetime import datetime, timezone

from sqlalchemy import (Boolean, Column, DateTime, Float, ForeignKey, Integer,
                        String, Text, UniqueConstraint, create_engine)
from sqlalchemy.orm import declarative_base, relationship, sessionmaker

DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "sqlite:///" + os.path.join(os.path.dirname(__file__), "..", "skillgap.db"))
engine = create_engine(DATABASE_URL,
                       connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {})
SessionLocal = sessionmaker(bind=engine, autoflush=False)
Base = declarative_base()


def now():
    return datetime.now(timezone.utc)


class OrgMixin:
    organization_id = Column(Integer, ForeignKey("organizations.id"), index=True)


class Organization(Base):
    __tablename__ = "organizations"
    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    plan = Column(String(50), default="pilot")
    created_at = Column(DateTime, default=now)


class User(Base, OrgMixin):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    name = Column(String(200), nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(40), nullable=False, default="employee")  # super_admin|org_admin|hr_manager|department_manager|employee
    department = Column(String(120), default="")
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=True)
    email_verified = Column(Boolean, default=False)
    verify_token = Column(String(120), nullable=True)
    reset_token = Column(String(120), nullable=True)
    created_at = Column(DateTime, default=now)


class Invitation(Base, OrgMixin):
    __tablename__ = "invitations"
    id = Column(Integer, primary_key=True)
    email = Column(String(255), nullable=False)
    role = Column(String(40), nullable=False)
    token = Column(String(120), unique=True, index=True)
    status = Column(String(30), default="pending")  # pending|accepted|revoked
    invited_by = Column(Integer, ForeignKey("users.id"))
    created_at = Column(DateTime, default=now)


class Department(Base, OrgMixin):
    __tablename__ = "departments"
    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False)
    manager_user_id = Column(Integer, ForeignKey("users.id"), nullable=True)


class JobRole(Base, OrgMixin):
    __tablename__ = "job_roles"
    id = Column(Integer, primary_key=True)
    name = Column(String(160), nullable=False)
    description = Column(Text, default="")
    version = Column(Integer, default=1)
    is_template = Column(Boolean, default=False)
    created_at = Column(DateTime, default=now)


class RoleCompetency(Base, OrgMixin):
    __tablename__ = "role_competencies"
    id = Column(Integer, primary_key=True)
    job_role_id = Column(Integer, ForeignKey("job_roles.id"), index=True)
    skill_id = Column(Integer, ForeignKey("skills.id"))
    skill_name = Column(String(160))
    required_level = Column(Integer, default=3)
    min_level = Column(Integer, default=1)
    weight = Column(Float, default=1.0)
    mandatory = Column(Boolean, default=False)
    description = Column(Text, default="")


class RoleVersion(Base, OrgMixin):
    __tablename__ = "role_versions"
    id = Column(Integer, primary_key=True)
    job_role_id = Column(Integer, ForeignKey("job_roles.id"), index=True)
    version = Column(Integer)
    snapshot_json = Column(Text)
    changed_by = Column(String(200), default="")
    created_at = Column(DateTime, default=now)


class Employee(Base, OrgMixin):
    __tablename__ = "employees"
    id = Column(Integer, primary_key=True)
    full_name = Column(String(200), nullable=False)
    email = Column(String(255), index=True)
    department = Column(String(120), default="")
    designation = Column(String(160), default="")
    job_role_id = Column(Integer, ForeignKey("job_roles.id"), nullable=True)
    manager_name = Column(String(200), default="")
    status = Column(String(30), default="active")  # active|archived
    years_experience = Column(Float, default=0)
    date_of_joining = Column(String(20), default="")
    education = Column(Text, default="")
    certifications = Column(Text, default="")
    resume_text = Column(Text, default="")
    created_at = Column(DateTime, default=now)
    updated_at = Column(DateTime, default=now, onupdate=now)


class SkillCategory(Base, OrgMixin):
    __tablename__ = "skill_categories"
    id = Column(Integer, primary_key=True)
    name = Column(String(120), nullable=False)


class Skill(Base, OrgMixin):
    __tablename__ = "skills"
    id = Column(Integer, primary_key=True)
    name = Column(String(160), nullable=False, index=True)
    category = Column(String(120), default="General")
    description = Column(Text, default="")
    aliases_json = Column(Text, default="[]")
    parent_skill_id = Column(Integer, ForeignKey("skills.id"), nullable=True)
    active = Column(Boolean, default=True)


class ProficiencyLevel(Base, OrgMixin):
    __tablename__ = "proficiency_levels"
    id = Column(Integer, primary_key=True)
    level = Column(Integer)
    name = Column(String(80))
    description = Column(Text, default="")


class EmployeeSkill(Base, OrgMixin):
    __tablename__ = "employee_skills"
    id = Column(Integer, primary_key=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), index=True)
    skill_id = Column(Integer, ForeignKey("skills.id"), nullable=True)
    skill_name = Column(String(160))
    category = Column(String(120), default="General")
    claimed_level = Column(Integer, nullable=True)
    verified_level = Column(Integer, nullable=True)
    tier = Column(String(40), default="mentioned")  # mentioned|self_reported|manager_validated|assessment_verified
    evidence = Column(Text, default="")
    confidence = Column(Float, default=0.5)
    verification_status = Column(String(30), default="pending_review")  # pending_review|approved|rejected
    source = Column(String(80), default="resume_extraction")
    extracted_at = Column(DateTime, default=now)
    reviewed_by = Column(String(200), default="")


class Document(Base, OrgMixin):
    __tablename__ = "documents"
    id = Column(Integer, primary_key=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), index=True)
    filename = Column(String(255))
    mime_type = Column(String(120), default="")
    size_bytes = Column(Integer, default=0)
    status = Column(String(30), default="pending")  # pending|processing|awaiting_review|completed|failed
    extracted_text = Column(Text, default="")
    chunk_count = Column(Integer, default=0)
    error = Column(Text, default="")
    created_at = Column(DateTime, default=now)


class GapAnalysis(Base, OrgMixin):
    __tablename__ = "gap_analyses"
    id = Column(Integer, primary_key=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), index=True)
    job_role_id = Column(Integer, nullable=True)
    alignment_score = Column(Float, default=0)
    details_json = Column(Text, default="{}")
    trigger = Column(String(80), default="manual")
    created_at = Column(DateTime, default=now)


class AgentRun(Base, OrgMixin):
    __tablename__ = "agent_runs"
    id = Column(Integer, primary_key=True)
    workflow_id = Column(String(80), index=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), nullable=True)
    status = Column(String(40), default="running")
    engine = Column(String(160), default="")
    steps_json = Column(Text, default="[]")
    created_at = Column(DateTime, default=now)
    updated_at = Column(DateTime, default=now, onupdate=now)


class LearningResource(Base, OrgMixin):
    __tablename__ = "learning_resources"
    id = Column(Integer, primary_key=True)
    title = Column(String(255))
    skill_name = Column(String(160), index=True)
    type = Column(String(60), default="internal_module")
    duration = Column(String(80), default="")
    difficulty = Column(String(40), default="Intermediate")
    url = Column(String(500), default="")


class LearningPlan(Base, OrgMixin):
    __tablename__ = "learning_plans"
    id = Column(Integer, primary_key=True)
    employee_id = Column(Integer, ForeignKey("employees.id"), index=True)
    status = Column(String(30), default="draft")  # draft|approved|rejected|completed
    approved_by = Column(String(200), default="")
    created_at = Column(DateTime, default=now)


class LearningPlanItem(Base, OrgMixin):
    __tablename__ = "learning_plan_items"
    id = Column(Integer, primary_key=True)
    plan_id = Column(Integer, ForeignKey("learning_plans.id"), index=True)
    skill_name = Column(String(160))
    phase = Column(String(40))  # Learn|Practice|Project|Reassess
    title = Column(String(255))
    objective = Column(Text, default="")
    resource_title = Column(String(255), default="")
    estimated_duration = Column(String(80), default="")
    difficulty = Column(String(40), default="Intermediate")
    assignment = Column(Text, default="")
    completion_criteria = Column(Text, default="")
    assessment_criteria = Column(Text, default="")
    status = Column(String(30), default="not_started")  # not_started|in_progress|completed


class Assessment(Base, OrgMixin):
    __tablename__ = "assessments"
    id = Column(Integer, primary_key=True)
    title = Column(String(255))
    skill_name = Column(String(160), index=True)
    level = Column(Integer, default=3)
    version = Column(Integer, default=1)
    created_at = Column(DateTime, default=now)


class AssessmentQuestion(Base, OrgMixin):
    __tablename__ = "assessment_questions"
    id = Column(Integer, primary_key=True)
    assessment_id = Column(Integer, ForeignKey("assessments.id"), index=True)
    type = Column(String(30), default="mcq")  # mcq|scenario
    prompt = Column(Text)
    options_json = Column(Text, default="[]")
    correct_index = Column(Integer, nullable=True)
    rubric = Column(Text, default="")


class AssessmentAttempt(Base, OrgMixin):
    __tablename__ = "assessment_attempts"
    id = Column(Integer, primary_key=True)
    assessment_id = Column(Integer, ForeignKey("assessments.id"))
    employee_id = Column(Integer, ForeignKey("employees.id"), index=True)
    status = Column(String(30), default="assigned")  # assigned|submitted|scored|needs_human_review
    score = Column(Float, nullable=True)
    answers_json = Column(Text, default="{}")
    feedback = Column(Text, default="")
    assigned_at = Column(DateTime, default=now)
    submitted_at = Column(DateTime, nullable=True)


class Notification(Base, OrgMixin):
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True, index=True)
    role_target = Column(String(40), default="")
    title = Column(String(255))
    body = Column(Text, default="")
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=now)


class AuditLog(Base, OrgMixin):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True)
    actor = Column(String(255), default="")
    action = Column(String(120))
    detail = Column(Text, default="")
    created_at = Column(DateTime, default=now)


class McpExecution(Base, OrgMixin):
    __tablename__ = "mcp_tool_executions"
    id = Column(Integer, primary_key=True)
    integration = Column(String(60))
    tool = Column(String(120))
    status = Column(String(30))
    detail = Column(Text, default="")
    actor = Column(String(255), default="")
    created_at = Column(DateTime, default=now)


class JobRecord(Base, OrgMixin):
    __tablename__ = "job_records"
    id = Column(Integer, primary_key=True)
    kind = Column(String(80))
    status = Column(String(30), default="pending")
    detail = Column(Text, default="")
    trace_id = Column(String(80), default="")
    created_at = Column(DateTime, default=now)
    finished_at = Column(DateTime, nullable=True)
