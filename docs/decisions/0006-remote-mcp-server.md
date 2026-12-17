# 0006 – Remote MCP server with four tools

- **Status:** accepted
- **Date:** 2026-12-16
- **Note:** extended by 0021 (`show_status`); 0019 plans `add_display`/`remove_display`.

## Context
Claude Code on the web and Claude chat integrate external capabilities via remote MCP connectors.

## Decision
The relay is a remote MCP server (HTTP transport) with tools `show_html`, `show_url`, `list_displays` (incl. profiles) and `power` (screen on/off).

## Rationale
One connector works in both Claude surfaces; small, clear tool set.

## Alternatives
- Custom REST API called via curl from Claude Code: unusable from chat.
- Local MCP server (stdio): unavailable in web sessions.
