"""Google Calendar MCP server (FastMCP, stdio).

Tools: create_learning_event, schedule_assessment, update_learning_event.
Calendar defaults to the service account's primary calendar; override with
GOOGLE_CALENDAR_ID. Credentials: GOOGLE_SERVICE_ACCOUNT_JSON or
GOOGLE_APPLICATION_CREDENTIALS. Note: service accounts cannot invite
attendees outside the domain unless domain-wide delegation is configured —
attendee invites are attempted and API errors are reported, never hidden.
Run: python -m app.mcp_servers.google_calendar_server
"""
from __future__ import annotations

import os
from datetime import datetime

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

mcp = FastMCP("skillgap-google-calendar")
_SCOPES = ["https://www.googleapis.com/auth/calendar.events"]


def _calendar():
    return google_service("calendar", "v3", _SCOPES)


def _calendar_id() -> str:
    return os.environ.get("GOOGLE_CALENDAR_ID") or "primary"


def _check_times(start_iso: str, end_iso: str):
    start = require_str(start_iso, "start_iso")
    if isinstance(start, dict):
        return start
    end = require_str(end_iso, "end_iso")
    if isinstance(end, dict):
        return end
    try:
        s = datetime.fromisoformat(start.replace("Z", "+00:00"))
        e = datetime.fromisoformat(end.replace("Z", "+00:00"))
    except ValueError:
        return invalid("start_iso/end_iso must be ISO-8601 datetimes")
    if e <= s:
        return invalid("end_iso must be after start_iso")
    return start, end


def _create(title: str, start_iso: str, end_iso: str, attendees: list[str]) -> dict:
    t = require_str(title, "title")
    if isinstance(t, dict):
        return t
    times = _check_times(start_iso, end_iso)
    if isinstance(times, dict):
        return times
    start, end = times
    missing = google_missing_env()
    if missing:
        return not_configured(missing)
    body: dict = {
        "summary": t,
        "start": {"dateTime": start},
        "end": {"dateTime": end},
    }
    if attendees:
        body["attendees"] = [{"email": a} for a in attendees]
    try:
        event = (
            _calendar()
            .events()
            .insert(calendarId=_calendar_id(), body=body, sendUpdates="all")
            .execute()
        )
    except Exception as exc:
        return api_error(exc)
    return {
        "ok": True,
        "event_id": event.get("id"),
        "html_link": event.get("htmlLink"),
        "summary": event.get("summary"),
        "start": event.get("start"),
        "end": event.get("end"),
    }


@mcp.tool()
def create_learning_event(
    title: str, start_iso: str, end_iso: str, attendees_json: str
) -> dict:
    """Create a learning-session calendar event. attendees_json is a JSON
    array of attendee email strings (may be '[]'). Times are ISO-8601."""
    attendees = parse_json_arg(attendees_json, "attendees_json", list)
    if isinstance(attendees, dict):
        return attendees
    emails = []
    for a in attendees:
        email = a.get("email") if isinstance(a, dict) else a
        if not isinstance(email, str) or "@" not in email:
            return invalid("'attendees_json' entries must be email strings")
        emails.append(email)
    return _create(title, start_iso, end_iso, emails)


@mcp.tool()
def schedule_assessment(
    title: str, start_iso: str, end_iso: str, attendee: str
) -> dict:
    """Schedule a skill-assessment event with one attendee (email)."""
    email = require_str(attendee, "attendee")
    if isinstance(email, dict):
        return email
    if "@" not in email:
        return invalid("'attendee' must be an email address")
    return _create(title, start_iso, end_iso, [email])


@mcp.tool()
def update_learning_event(
    event_id: str, title: str, start_iso: str, end_iso: str
) -> dict:
    """Update the title and time of an existing learning event."""
    eid = require_str(event_id, "event_id")
    if isinstance(eid, dict):
        return eid
    t = require_str(title, "title")
    if isinstance(t, dict):
        return t
    times = _check_times(start_iso, end_iso)
    if isinstance(times, dict):
        return times
    start, end = times
    missing = google_missing_env()
    if missing:
        return not_configured(missing)
    try:
        event = (
            _calendar()
            .events()
            .patch(
                calendarId=_calendar_id(),
                eventId=eid,
                body={
                    "summary": t,
                    "start": {"dateTime": start},
                    "end": {"dateTime": end},
                },
                sendUpdates="all",
            )
            .execute()
        )
    except Exception as exc:
        return api_error(exc)
    return {
        "ok": True,
        "event_id": event.get("id"),
        "html_link": event.get("htmlLink"),
        "summary": event.get("summary"),
        "start": event.get("start"),
        "end": event.get("end"),
    }


if __name__ == "__main__":
    mcp.run()
