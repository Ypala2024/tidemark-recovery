---
name: qa-release-gate
description: The checks that must pass before Tidemark Recovery ships. Use before any hand-off or push.
---

# qa-release-gate

- `npm test` → all unit tests pass (deadlines, FEMA parsing, allow-list, change-block parser).
- `npm run test:e2e` (Playwright, mocked `/api/*`): home at 390×844 with no horizontal scroll; county pick shows FEMA + alerts; damage log persists after reload; agents page shows sign-in when logged out.
- No secrets: `grep -rE "sk-ant-|github_pat_|sb_secret_" -- . ':!*.md'` finds nothing.
- Manifest icons exist; service worker registers.
