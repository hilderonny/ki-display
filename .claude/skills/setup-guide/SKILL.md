---
name: setup-guide
description: Write or fix a step-by-step setup guide (docs/setup-*.md) that the owner executes on the VPS, a Pi or a display device, process their reported results, and verify the deployment. Use when a change needs a rollout, when the owner reports a setup step's output or error, or when a setup milestone is to be accepted.
---

# Setup guides and the feedback loop

The owner sets up VPS and Pis by hand; Claude has no access to them (decision 0001).

1. **Write** numbered steps in `docs/setup-*.md` (English): command, expected result, check. Placeholders only (`<DOMAIN>`, `<DISPLAY_TOKEN>` …), never real values (0002). No volatile numbers (test counts, versions); say "all passed".
2. **Hand over** the steps in German, one section at a time. The owner reports step number + output.
3. **Fix** the guide where reality differed, and record the actual state (versions, steps done, deviations) in `docs/operations.md`.
4. **Verify** after setup or update: `VERIFY_BASE_URL=https://<DOMAIN> npm --prefix relay run verify:deployment` from the session (unauthenticated checks); authenticated checks and `relay/deploy/check-host.sh` are run by the owner on the VPS (`docs/architecture/deployment.md`). Record date, commit and result in `docs/operations.md`.
5. A setup milestone is done only when the verification passes.
6. Scope: check only what the relay strictly needs; never general host settings (SSH, firewall, other ports, updates).
7. Every development step ships the guide changes and deployment checks needed to roll it out.
