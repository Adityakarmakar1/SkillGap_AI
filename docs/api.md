# API
REST under /api/v1, Bearer JWT, OpenAPI at /docs. Domains: auth, organizations,
invitations, employees (+import preview/confirm, export.csv), documents,
skills, skill-categories, proficiency-levels, employees/{id}/extract,
employees/{id}/agent-workflow, agent-runs/{id}/resume, job-roles
(+competencies, clone, versions), role-templates, employees/{id}/gap-analysis
(+history), dashboard (overview/skill-gaps/trends), learning-resources,
learning-plans (+approve, items), assessments (+assign, attempts submit),
notifications, reports/{type}?format=csv|pdf, integrations
(+test, tools/{tool}/call, executions), audit-logs, /health.
Errors: 401 sign-in, 403 permission, 404 not found (also cross-tenant), 400 validation.
