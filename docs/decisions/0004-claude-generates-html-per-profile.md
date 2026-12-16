# 0004 – Claude generates complete HTML per display profile

- **Status:** accepted
- **Date:** 2026-12-16

## Context
Screens differ in size, viewing distance and input capability.

## Decision
Claude generates complete HTML documents (resources inline or via CDN), designed for the display profile (resolution, viewing distance, input) returned by `list_displays`.

## Rationale
Maximum design freedom without a template system; the profile yields legible output per screen.

## Alternatives
- Fixed templates/widgets fed with data: consistent but inflexible.
- Rendered Markdown: simple but limited (no diagrams/interaction).
