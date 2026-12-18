"""SkillGap AI MCP servers (official `mcp` SDK, FastMCP, stdio transport).

Each server is runnable as:  python -m app.mcp_servers.<name>_server
Tool discovery works with no credentials; tool *execution* checks env
credentials and returns {"ok": False, "error": "not_configured",
"missing_env": [...]} when they are absent. Nothing is faked.

Google credentials (either one):
  GOOGLE_SERVICE_ACCOUNT_JSON   raw service-account JSON string
  GOOGLE_APPLICATION_CREDENTIALS  path to the service-account JSON file
Slack credentials:
  SLACK_BOT_TOKEN               bot token (xoxb-...) with chat:write scope
"""
from __future__ import annotations

import json
import os
from typing import Any

GOOGLE_ENV_VARS = ["GOOGLE_SERVICE_ACCOUNT_JSON", "GOOGLE_APPLICATION_CREDENTIALS"]


def not_configured(missing: list[str]) -> dict:
    return {"ok": False, "error": "not_configured", "missing_env": missing}


def invalid(detail: str) -> dict:
    return {"ok": False, "error": "invalid_argument", "detail": detail}


def api_error(exc: Exception) -> dict:
    # Never include credential material; API error strings are safe to surface.
    return {"ok": False, "error": "api_error", "detail": str(exc)[:500]}


def require_str(value: Any, field: str) -> str | dict:
    if not isinstance(value, str) or not value.strip():
        return invalid(f"'{field}' must be a non-empty string")
    return value.strip()


def parse_json_arg(value: Any, field: str, expect: type) -> Any:
    """Accept a JSON string (per tool signature) or an already-parsed value."""
    if isinstance(value, expect):
        return value
    if isinstance(value, str):
        try:
            parsed = json.loads(value)
        except json.JSONDecodeError:
            return invalid(f"'{field}' must be valid JSON")
        if isinstance(parsed, expect):
            return parsed
    return invalid(f"'{field}' must be a JSON {expect.__name__}")


def google_missing_env() -> list[str]:
    """Empty list if either Google credential env var is present."""
    if os.environ.get("GOOGLE_SERVICE_ACCOUNT_JSON") or os.environ.get(
        "GOOGLE_APPLICATION_CREDENTIALS"
    ):
        return []
    return list(GOOGLE_ENV_VARS)


def google_service(api: str, version: str, scopes: list[str]):
    """Build an official googleapiclient service from env credentials.

    Raises RuntimeError with a clean message if credentials are unusable.
    Callers check google_missing_env() first for the not_configured shape.
    """
    from google.oauth2 import service_account
    from googleapiclient.discovery import build

    raw = os.environ.get("GOOGLE_SERVICE_ACCOUNT_JSON")
    path = os.environ.get("GOOGLE_APPLICATION_CREDENTIALS")
    try:
        if raw:
            try:
                info = json.loads(raw)
            except json.JSONDecodeError:
                info = None
            if isinstance(info, dict):
                creds = service_account.Credentials.from_service_account_info(
                    info, scopes=scopes
                )
            elif os.path.isfile(raw):  # tolerate a path in the JSON var
                creds = service_account.Credentials.from_service_account_file(
                    raw, scopes=scopes
                )
            else:
                raise RuntimeError(
                    "GOOGLE_SERVICE_ACCOUNT_JSON is not valid service-account JSON"
                )
        elif path:
            if not os.path.isfile(path):
                raise RuntimeError(
                    "GOOGLE_APPLICATION_CREDENTIALS does not point to a file"
                )
            creds = service_account.Credentials.from_service_account_file(
                path, scopes=scopes
            )
        else:  # pragma: no cover - guarded by google_missing_env()
            raise RuntimeError("Google credentials not configured")
    except RuntimeError:
        raise
    except Exception as exc:
        raise RuntimeError(f"Google credentials unusable: {exc}") from exc
    return build(api, version, credentials=creds, cache_discovery=False)
