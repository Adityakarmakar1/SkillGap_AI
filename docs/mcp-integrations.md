# MCP integrations
Official Python MCP SDK. Backend MCP client manager: stdio transport, live
tool discovery, argument validation, role permission checks, execution logging
(mcp_tool_executions), health via Integrations page test button.
Servers (backend/app/mcp_servers/): google_drive (search_employee_documents,
retrieve_authorized_document, search_learning_resources), google_sheets
(import_employee_records, retrieve_competency_framework, export_skill_report),
google_calendar (create_learning_event, schedule_assessment,
update_learning_event), slack (send_learning_notification,
send_manager_review_notification). Backed by official Google APIs
(service-account env GOOGLE_SERVICE_ACCOUNT_JSON or
GOOGLE_APPLICATION_CREDENTIALS) and Slack Web API (SLACK_BOT_TOKEN).
Tokens live in env only, never exposed to LLM/UI. Without credentials every
integration reports Not configured and tool calls return a clean
not_configured error — success is never fabricated.
