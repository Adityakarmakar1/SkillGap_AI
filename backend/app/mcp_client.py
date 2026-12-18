"""SkillGap AI — MCP client layer for external integrations.

Registry of the four MCP servers in app.mcp_servers (Google Drive, Google
Sheets, Google Calendar, Slack). Status is honest: an integration is
"connected" only when its required env credentials are actually present.
Tool discovery (`list_tools_live`) spawns the real server over stdio and
works without credentials; tool execution (`call_tool`) validates the
integration/tool/arguments, refuses cleanly with not_configured when
credentials are missing, and otherwise executes through the MCP protocol.
"""
from __future__ import annotations

import asyncio
import json
import os
import sys
import threading
from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parent.parent  # .../backend

_GOOGLE_ENV = ["GOOGLE_SERVICE_ACCOUNT_JSON", "GOOGLE_APPLICATION_CREDENTIALS"]

INTEGRATIONS: dict[str, dict] = {
    "google_drive": {
        "label": "Google Drive",
        "env_vars": list(_GOOGLE_ENV),
        "env_any_of": list(_GOOGLE_ENV),  # either credential form suffices
        "server_module": "app.mcp_servers.google_drive_server",
        "tools": [
            {"name": "search_employee_documents",
             "description": "Search Drive for employee documents (e.g. resumes).",
             "parameters": ["query"]},
            {"name": "retrieve_authorized_document",
             "description": "Retrieve metadata/text of an authorized Drive file.",
             "parameters": ["file_id"]},
            {"name": "search_learning_resources",
             "description": "Search Drive for internal learning resources.",
             "parameters": ["query"]},
        ],
    },
    "google_sheets": {
        "label": "Google Sheets",
        "env_vars": list(_GOOGLE_ENV),
        "env_any_of": list(_GOOGLE_ENV),
        "server_module": "app.mcp_servers.google_sheets_server",
        "tools": [
            {"name": "import_employee_records",
             "description": "Read employee records from a Sheet range.",
             "parameters": ["spreadsheet_id", "range"]},
            {"name": "retrieve_competency_framework",
             "description": "Read a competency framework from a Sheet range.",
             "parameters": ["spreadsheet_id", "range"]},
            {"name": "export_skill_report",
             "description": "Append skill-report rows (JSON array of arrays) to a Sheet.",
             "parameters": ["spreadsheet_id", "rows_json"]},
        ],
    },
    "google_calendar": {
        "label": "Google Calendar",
        "env_vars": list(_GOOGLE_ENV),
        "env_any_of": list(_GOOGLE_ENV),
        "optional_env_vars": ["GOOGLE_CALENDAR_ID"],
        "server_module": "app.mcp_servers.google_calendar_server",
        "tools": [
            {"name": "create_learning_event",
             "description": "Create a learning-session calendar event.",
             "parameters": ["title", "start_iso", "end_iso", "attendees_json"]},
            {"name": "schedule_assessment",
             "description": "Schedule a skill-assessment event for one attendee.",
             "parameters": ["title", "start_iso", "end_iso", "attendee"]},
            {"name": "update_learning_event",
             "description": "Update title/time of an existing learning event.",
             "parameters": ["event_id", "title", "start_iso", "end_iso"]},
        ],
    },
    "slack": {
        "label": "Slack",
        "env_vars": ["SLACK_BOT_TOKEN"],
        "server_module": "app.mcp_servers.slack_server",
        "tools": [
            {"name": "send_learning_notification",
             "description": "Send a learning-plan notification to a Slack channel.",
             "parameters": ["channel", "text"]},
            {"name": "send_manager_review_notification",
             "description": "Send a manager/HR review notification to a Slack channel.",
             "parameters": ["channel", "text"]},
        ],
    },
}

_ALIASES = {
    "drive": "google_drive",
    "sheets": "google_sheets",
    "calendar": "google_calendar",
    "google-drive": "google_drive",
    "google-sheets": "google_sheets",
    "google-calendar": "google_calendar",
}


def _canonical(name: str) -> str:
    key = str(name or "").strip().lower()
    return _ALIASES.get(key, key)


def _missing_env(entry: dict) -> list[str]:
    any_of = entry.get("env_any_of")
    if any_of:
        if any(os.environ.get(v) for v in any_of):
            return []
        return list(any_of)
    return [v for v in entry.get("env_vars", []) if not os.environ.get(v)]


def integration_status(name: str) -> dict:
    """Honest status: 'connected' only if required env credentials exist."""
    key = _canonical(name)
    entry = INTEGRATIONS.get(key)
    if entry is None:
        return {
            "name": key, "label": key, "status": "not_configured",
            "env_vars": [], "tools": [], "missing_env": [],
            "error": "unknown_integration",
        }
    missing = _missing_env(entry)
    return {
        "name": key,
        "label": entry["label"],
        "status": "connected" if not missing else "not_configured",
        "env_vars": list(entry["env_vars"]),
        "optional_env_vars": list(entry.get("optional_env_vars", [])),
        "missing_env": missing,
        "server_module": entry["server_module"],
        "tools": [
            {"name": t["name"], "description": t["description"]}
            for t in entry["tools"]
        ],
    }


def all_integration_statuses() -> list[dict]:
    return [integration_status(name) for name in INTEGRATIONS]


def _server_params(entry: dict):
    from mcp import StdioServerParameters

    env = dict(os.environ)
    env["PYTHONPATH"] = str(_BACKEND_DIR) + (
        os.pathsep + env["PYTHONPATH"] if env.get("PYTHONPATH") else ""
    )
    return StdioServerParameters(
        command=sys.executable,
        args=["-m", entry["server_module"]],
        env=env,
        cwd=str(_BACKEND_DIR),
    )


async def list_tools_live(name: str) -> list[dict]:
    """Spawn the integration's MCP server over stdio and discover its tools.

    Works without credentials (discovery only). Raises ValueError for an
    unknown integration, RuntimeError if the server cannot be reached.
    """
    key = _canonical(name)
    entry = INTEGRATIONS.get(key)
    if entry is None:
        raise ValueError(f"unknown integration: {name}")
    try:
        from mcp import ClientSession
        from mcp.client.stdio import stdio_client
    except ImportError as exc:
        raise RuntimeError("mcp SDK is not installed (pip install 'mcp<2')") from exc

    async def _discover() -> list[dict]:
        async with stdio_client(_server_params(entry)) as (read, write):
            async with ClientSession(read, write) as session:
                await session.initialize()
                result = await session.list_tools()
                return [
                    {
                        "name": tool.name,
                        "description": tool.description or "",
                        "input_schema": getattr(tool, "inputSchema", None),
                    }
                    for tool in result.tools
                ]

    try:
        return await asyncio.wait_for(_discover(), timeout=30)
    except asyncio.TimeoutError as exc:
        raise RuntimeError(f"MCP tool discovery timed out for {key}") from exc


def _parse_tool_result(result) -> dict:
    """Normalize an MCP CallToolResult into {ok, result|error, ...}."""
    structured = getattr(result, "structuredContent", None)
    payload = structured if isinstance(structured, dict) else None
    if payload is None:
        texts = [
            getattr(c, "text", "")
            for c in (getattr(result, "content", None) or [])
            if getattr(c, "type", None) == "text" and getattr(c, "text", None)
        ]
        if texts:
            try:
                parsed = json.loads(texts[0])
                payload = parsed if isinstance(parsed, dict) else {"value": parsed}
            except json.JSONDecodeError:
                payload = {"text": "\n".join(texts)}
    if getattr(result, "isError", False):
        detail = (payload or {}).get("detail") or (payload or {}).get("text") or "tool error"
        return {"ok": False, "error": "tool_error", "detail": str(detail)[:500],
                "result": payload}
    if isinstance(payload, dict) and payload.get("ok") is False:
        out = {"ok": False, "error": payload.get("error", "tool_error"),
               "result": payload}
        if payload.get("missing_env"):
            out["missing_env"] = payload["missing_env"]
        if payload.get("detail"):
            out["detail"] = payload["detail"]
        return out
    return {"ok": True, "result": payload if payload is not None else {}}


async def call_tool(name: str, tool: str, arguments: dict) -> dict:
    """Execute a tool through the MCP client.

    Validates integration, tool name, and arguments against the registry
    before spawning anything. Returns {ok: True, result} or
    {ok: False, error, ...}; missing credentials give a clean
    not_configured error naming the missing env vars.
    """
    key = _canonical(name)
    entry = INTEGRATIONS.get(key)
    if entry is None:
        return {"ok": False, "error": "unknown_integration",
                "detail": f"unknown integration: {name}"}
    tool_entry = next((t for t in entry["tools"] if t["name"] == tool), None)
    if tool_entry is None:
        return {"ok": False, "error": "unknown_tool",
                "detail": f"{key} has no tool '{tool}'",
                "available_tools": [t["name"] for t in entry["tools"]]}
    if not isinstance(arguments, dict):
        return {"ok": False, "error": "invalid_argument",
                "detail": "arguments must be an object"}
    required = tool_entry.get("parameters", [])
    missing_args = [p for p in required if p not in arguments]
    if missing_args:
        return {"ok": False, "error": "invalid_argument",
                "detail": f"missing argument(s): {', '.join(missing_args)}"}
    unexpected = [k for k in arguments if k not in required]
    if unexpected:
        return {"ok": False, "error": "invalid_argument",
                "detail": f"unexpected argument(s): {', '.join(unexpected)}"}
    for param in required:
        value = arguments[param]
        if not isinstance(value, str) or not value.strip():
            return {"ok": False, "error": "invalid_argument",
                    "detail": f"'{param}' must be a non-empty string"}

    missing = _missing_env(entry)
    if missing:
        return {"ok": False, "error": "not_configured", "missing_env": missing,
                "integration": key, "tool": tool}

    try:
        from mcp import ClientSession
        from mcp.client.stdio import stdio_client
    except ImportError:
        return {"ok": False, "error": "mcp_not_installed",
                "detail": "mcp SDK is not installed (pip install 'mcp<2')"}

    async def _call():
        async with stdio_client(_server_params(entry)) as (read, write):
            async with ClientSession(read, write) as session:
                await session.initialize()
                return await session.call_tool(tool, arguments)

    try:
        result = await asyncio.wait_for(_call(), timeout=60)
    except asyncio.TimeoutError:
        return {"ok": False, "error": "timeout",
                "detail": f"MCP call {key}.{tool} timed out"}
    except Exception as exc:
        return {"ok": False, "error": "mcp_error", "detail": str(exc)[:500]}
    out = _parse_tool_result(result)
    out.setdefault("integration", key)
    out.setdefault("tool", tool)
    return out


def _run_sync(coro_factory):
    """asyncio.run wrapper that also works inside a running event loop."""
    try:
        asyncio.get_running_loop()
    except RuntimeError:
        return asyncio.run(coro_factory())
    box: dict = {}

    def _target():
        try:
            box["value"] = asyncio.run(coro_factory())
        except BaseException as exc:  # propagate to caller thread
            box["error"] = exc

    thread = threading.Thread(target=_target, daemon=True)
    thread.start()
    thread.join()
    if "error" in box:
        raise box["error"]
    return box.get("value")


def list_tools_live_sync(name: str) -> list[dict]:
    return _run_sync(lambda: list_tools_live(name))


def call_tool_sync(name: str, tool: str, arguments: dict) -> dict:
    return _run_sync(lambda: call_tool(name, tool, arguments))
