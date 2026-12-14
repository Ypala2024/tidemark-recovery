---
name: qa-release-gate
description: The checks that must pass before Tidemark Recovery ships. Use before any hand-off or push.
---

# qa-release-gate

- `npm test` → all unit tests pass (deadlines, ics, FEMA parsing, NWS filtering, allow-list, change-block parser, role check, agent functions, config, damage log, static release checks).
- `npm run test:e2e` (Playwright Chromium, local server with mocked `/api/*`): home at 390×844 with no horizontal scroll; county pick shows FEMA + alerts; "Couldn't reach FEMA" on upstream failure; claim clock shows Celeste's dates; damage log persists after reload; agents page shows sign-in when logged out; every page ≥ 44 px targets; service worker registers, never caches `/api/agent*`, `/api/config` or auth, and works offline; no CSP violations.
- No secrets (Ines's fixed command; exit 1 = clean): `git grep -nE "sk-ant-|github_pat_|sb_secret_|eyJ[A-Za-z0-9_-]{20,}\." -- . ':!*.md'` finds nothing. `npm run check:secrets` runs the same scan (plus untracked files).
- Manifest icons exist at their stated sizes; service worker registers.
