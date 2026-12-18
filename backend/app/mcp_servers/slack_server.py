"""Slack MCP server (FastMCP, stdio).

Tools: send_learning_notification, send_manager_review_notification.
Calls the official Slack Web API (chat.postMessage) over httpx with
SLACK_BOT_TOKEN (bot token, chat:write scope; the bot must be a member of
the channel). Missing token -> not_configured, never a fake send.
Run: python -m app.mcp_servers.slack_server
"""
from __future__ import annotations

import os

try:
    from . import api_error, invalid, not_configured, require_str
except ImportError:  # direct script execution
    from app.mcp_servers import api_error, invalid, not_configured, require_str  # type: ignore

from mcp.server.fastmcp import FastMCP

mcp = FastMCP("skillgap-slack")


def _post(channel: str, text: str) -> dict:
    ch = require_str(channel, "channel")
    if isinstance(ch, dict):
        return ch
    msg = require_str(text, "text")
    if isinstance(msg, dict):
        return msg
    if len(msg) > 4000:
        return invalid("'text' exceeds Slack's 4000-character message limit")
    token = os.environ.get("SLACK_BOT_TOKEN")
    if not token:
        return not_configured(["SLACK_BOT_TOKEN"])
    try:
        import httpx

        resp = httpx.post(
            "https://slack.com/api/chat.postMessage",
            headers={"Authorization": f"Bearer {token}"},
            json={"channel": ch, "text": msg},
            timeout=30,
        )
        resp.raise_for_status()
        data = resp.json()
    except Exception as exc:
        return api_error(exc)
    if not data.get("ok"):
        return {
            "ok": False,
            "error": "slack_api_error",
            "detail": data.get("error", "unknown Slack error"),
        }
    return {"ok": True, "channel": data.get("channel"), "ts": data.get("ts")}


@mcp.tool()
def send_learning_notification(channel: str, text: str) -> dict:
    """Send a learning-plan notification to a Slack channel (name like
    '#learning' or a channel ID). Requires SLACK_BOT_TOKEN."""
    return _post(channel, text)


@mcp.tool()
def send_manager_review_notification(channel: str, text: str) -> dict:
    """Send a manager/HR review notification (e.g. evidence awaiting review)
    to a Slack channel. Requires SLACK_BOT_TOKEN."""
    return _post(channel, text)


if __name__ == "__main__":
    mcp.run()
