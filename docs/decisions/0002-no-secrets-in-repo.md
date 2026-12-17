# 0002 – No secrets in the repo

- **Status:** accepted
- **Date:** 2026-12-16
- **Note:** the repo is public since 0022.

## Context
The repo is cloned into cloud sessions and is potentially public.

## Decision
No tokens, passwords, IP addresses or private hostnames in the repo. Placeholders (`<VPS_HOST>`, `<CALLER_TOKEN>` …) and `.env.example` only. Real values only in `.env` on the machines (gitignored).

## Rationale
Git history is permanent; a committed secret must be considered compromised.

## Alternatives
- Encrypted secrets in repo (sops, git-crypt): more effort, key management; unnecessary at this scale.
