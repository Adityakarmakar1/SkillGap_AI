"""Google Sheets MCP server (FastMCP, stdio).

Tools: import_employee_records, retrieve_competency_framework,
export_skill_report. The service account must be shared on the spreadsheet
(Editor for export). Credentials: GOOGLE_SERVICE_ACCOUNT_JSON or
GOOGLE_APPLICATION_CREDENTIALS.
Run: python -m app.mcp_servers.google_sheets_server
"""
from __future__ import annotations

try:
    from . import (
        api_error, google_missing_env, google_service, invalid,
        not_configured, parse_json_arg, require_str,
    )
except ImportError:  # direct script execution
    from app.mcp_servers import (  # type: ignore
        api_error, google_missing_env, google_service, invalid,
        not_configured, parse_json_arg, require_str,
    )

from mcp.server.fastmcp import FastMCP

mcp = FastMCP("skillgap-google-sheets")
_SCOPES = ["https://www.googleapis.com/auth/spreadsheets"]


def _sheets():
    return google_service("sheets", "v4", _SCOPES)


def _read(spreadsheet_id: str, range_: str) -> dict:
    sid = require_str(spreadsheet_id, "spreadsheet_id")
    if isinstance(sid, dict):
        return sid
    rng = require_str(range_, "range")
    if isinstance(rng, dict):
        return rng
    missing = google_missing_env()
    if missing:
        return not_configured(missing)
    try:
        resp = (
            _sheets()
            .spreadsheets()
            .values()
            .get(spreadsheetId=sid, range=rng)
            .execute()
        )
    except Exception as exc:
        return api_error(exc)
    values = resp.get("values", [])
    return {
        "ok": True,
        "spreadsheet_id": sid,
        "range": resp.get("range", rng),
        "values": values,
        "row_count": len(values),
    }


@mcp.tool()
def import_employee_records(spreadsheet_id: str, range: str) -> dict:
    """Read employee records (rows) from a Google Sheet range, e.g.
    'Employees!A1:F100'. First row is returned as-is (header)."""
    return _read(spreadsheet_id, range)


@mcp.tool()
def retrieve_competency_framework(spreadsheet_id: str, range: str) -> dict:
    """Read a role competency framework (skill, required level, weight,
    mandatory rows) from a Google Sheet range."""
    return _read(spreadsheet_id, range)


@mcp.tool()
def export_skill_report(spreadsheet_id: str, rows_json: str) -> dict:
    """Append skill-report rows to a Google Sheet. rows_json must be a JSON
    array of arrays, e.g. '[["Priya","Python",4,4,"no_gap"]]'. The service
    account needs Editor access to the spreadsheet."""
    sid = require_str(spreadsheet_id, "spreadsheet_id")
    if isinstance(sid, dict):
        return sid
    rows = parse_json_arg(rows_json, "rows_json", list)
    if isinstance(rows, dict):
        return rows
    if not rows or not all(isinstance(r, list) for r in rows):
        return invalid("'rows_json' must be a non-empty JSON array of arrays")
    missing = google_missing_env()
    if missing:
        return not_configured(missing)
    try:
        resp = (
            _sheets()
            .spreadsheets()
            .values()
            .append(
                spreadsheetId=sid,
                range="A1",
                valueInputOption="RAW",
                insertDataOption="INSERT_ROWS",
                body={"values": rows},
            )
            .execute()
        )
    except Exception as exc:
        return api_error(exc)
    updates = resp.get("updates", {})
    return {
        "ok": True,
        "spreadsheet_id": sid,
        "updated_range": updates.get("updatedRange"),
        "updated_rows": updates.get("updatedRows"),
        "updated_cells": updates.get("updatedCells"),
    }


if __name__ == "__main__":
    mcp.run()
