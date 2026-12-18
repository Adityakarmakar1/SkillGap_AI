"""Google Drive MCP server (FastMCP, stdio).

Tools: search_employee_documents, retrieve_authorized_document,
search_learning_resources. Read-only Drive scope; the service account only
sees files explicitly shared with it — that sharing IS the authorization.
Credentials: GOOGLE_SERVICE_ACCOUNT_JSON or GOOGLE_APPLICATION_CREDENTIALS.
Run: python -m app.mcp_servers.google_drive_server
"""
from __future__ import annotations

try:
    from . import api_error, google_missing_env, google_service, invalid, not_configured, require_str
except ImportError:  # direct script execution
    from app.mcp_servers import (  # type: ignore
        api_error, google_missing_env, google_service, invalid, not_configured, require_str,
    )

from mcp.server.fastmcp import FastMCP

mcp = FastMCP("skillgap-google-drive")
_SCOPES = ["https://www.googleapis.com/auth/drive.readonly"]
_FIELDS = "files(id,name,mimeType,modifiedTime,webViewLink,size)"


def _drive():
    return google_service("drive", "v3", _SCOPES)


def _search(query: str) -> dict:
    q = require_str(query, "query")
    if isinstance(q, dict):
        return q
    missing = google_missing_env()
    if missing:
        return not_configured(missing)
    safe = q.replace("\\", "\\\\").replace("'", "\\'")
    try:
        resp = (
            _drive()
            .files()
            .list(
                q=f"(name contains '{safe}' or fullText contains '{safe}') "
                  "and trashed = false",
                pageSize=20,
                fields=_FIELDS,
                orderBy="modifiedTime desc",
            )
            .execute()
        )
    except Exception as exc:
        return api_error(exc)
    return {"ok": True, "query": q, "files": resp.get("files", [])}


@mcp.tool()
def search_employee_documents(query: str) -> dict:
    """Search Drive (files shared with the service account) for employee
    documents such as resumes matching the query text."""
    return _search(query)


@mcp.tool()
def search_learning_resources(query: str) -> dict:
    """Search Drive for internal learning resources matching the query text."""
    return _search(query)


@mcp.tool()
def retrieve_authorized_document(file_id: str) -> dict:
    """Retrieve metadata and, for text-like files, the text content of a
    Drive file the service account is authorized to read."""
    fid = require_str(file_id, "file_id")
    if isinstance(fid, dict):
        return fid
    missing = google_missing_env()
    if missing:
        return not_configured(missing)
    try:
        drive = _drive()
        meta = (
            drive.files()
            .get(fileId=fid, fields="id,name,mimeType,modifiedTime,webViewLink,size")
            .execute()
        )
        mime = meta.get("mimeType", "")
        text = None
        if mime == "application/vnd.google-apps.document":
            raw = drive.files().export(fileId=fid, mimeType="text/plain").execute()
            text = raw.decode("utf-8", "replace") if isinstance(raw, bytes) else str(raw)
        elif mime.startswith("text/") or mime in ("application/json",):
            raw = drive.files().get_media(fileId=fid).execute()
            text = raw.decode("utf-8", "replace") if isinstance(raw, bytes) else str(raw)
        result = {"ok": True, "file": meta}
        if text is not None:
            result["text"] = text[:20000]
            result["truncated"] = len(text) > 20000
        else:
            result["text"] = None
            result["note"] = f"Content not extracted for mimeType {mime}; metadata only."
        return result
    except Exception as exc:
        return api_error(exc)


if __name__ == "__main__":
    mcp.run()
