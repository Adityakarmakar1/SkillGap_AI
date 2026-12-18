# Database
Normalized relational schema, every tenant record carries organization_id.
Migrations: Alembic (backend/migrations, 0001_initial). SQLite default,
PostgreSQL via DATABASE_URL.
```mermaid
erDiagram
  organizations ||--o{ users : has
  organizations ||--o{ employees : has
  organizations ||--o{ job_roles : defines
  job_roles ||--o{ role_competencies : requires
  skills ||--o{ role_competencies : referenced_by
  employees ||--o{ employee_skills : has
  employees ||--o{ documents : uploads
  employees ||--o{ gap_analyses : analysed
  employees ||--o{ learning_plans : assigned
  learning_plans ||--o{ learning_plan_items : contains
  assessments ||--o{ assessment_questions : contains
  assessments ||--o{ assessment_attempts : attempted
  employees ||--o{ assessment_attempts : takes
  organizations ||--o{ notifications : receives
  organizations ||--o{ audit_logs : records
  organizations ||--o{ mcp_tool_executions : logs
  organizations ||--o{ agent_runs : runs
  organizations ||--o{ invitations : sends
```
Tables: organizations, users, invitations, departments, employees, job_roles,
role_competencies, role_versions, skill_categories, skills, proficiency_levels,
employee_skills (evidence/confidence/tier/status), documents, gap_analyses,
agent_runs, learning_resources, learning_plans, learning_plan_items,
assessments, assessment_questions, assessment_attempts, notifications,
audit_logs, mcp_tool_executions, job_records. History rows are never overwritten.
