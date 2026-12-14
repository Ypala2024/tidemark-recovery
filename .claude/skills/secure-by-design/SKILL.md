---
name: secure-by-design
description: Security rules every Tidemark Recovery agent follows. Use before writing code that handles secrets, auth, user input or external calls.
---

# secure-by-design

1. Secrets only in Netlify env vars; never in code, prompts, commits or the browser.
2. Verify auth and role on the server for every privileged request.
3. Least privilege: fine-grained GitHub token for this repo only, Contents read/write.
4. Protected from agents (server allow-list, case-insensitive, encoded variants rejected): `public/_headers`, `public/_redirects`, `public/sw.js`, `public/js/auth.js`, `public/agents.html`, `public/js/agents.js`, `public/css/app.css`, `public/js/pwa.js`, any script directly inside `public/` (`public/*.js|mjs|cjs`), any path starting `public/agents`, vendored libraries; knowledge writes only to the agent's own folder (D10, D18, D19).
5. Validate every input (fips = 3 digits, dates ISO, paths against allow-list, sizes capped).
6. Escape all text you insert into HTML (`textContent`, never `innerHTML` with user or API text).
7. Headers in `netlify.toml` (never in an agent-editable file): CSP, X-Frame-Options DENY, nosniff, Referrer-Policy strict-origin-when-cross-origin.
8. Rate limit agent calls; kill switch: agents run only when `AGENTS_ENABLED` is exactly `"true"` (fail closed, D10).
9. Damage-log data stays on the device.
