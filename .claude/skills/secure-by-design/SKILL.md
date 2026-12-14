---
name: secure-by-design
description: Security rules every Tidemark Recovery agent follows. Use before writing code that handles secrets, auth, user input or external calls.
---

# secure-by-design

1. Secrets only in Netlify env vars; never in code, prompts, commits or the browser.
2. Verify auth and role on the server for every privileged request.
3. Least privilege: fine-grained GitHub token for this repo only, Contents read/write.
4. Validate every input (fips = 3 digits, dates ISO, paths against allow-list, sizes capped).
5. Escape all text you insert into HTML (`textContent`, never `innerHTML` with user or API text).
6. Headers in `netlify.toml` (never in an agent-editable file): CSP, X-Frame-Options DENY, nosniff, Referrer-Policy strict-origin-when-cross-origin.
7. Rate limit agent calls; kill switch: agents run only when `AGENTS_ENABLED` is exactly `"true"` (fail closed, D10).
8. Damage-log data stays on the device.
