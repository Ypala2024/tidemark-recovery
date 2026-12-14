---
name: agent-console-protocol
description: The contract between the Agents page, the agent-chat function and the agent-commit function: how agents propose changes and how approved changes are committed. Use for any Agents-page work.
---

# agent-console-protocol

## Proposing a change
An agent that wants to change files ends its reply with exactly one block:
````
```change
{"summary":"Make wind over 20 mph lower the score more","files":[{"path":"public/js/deadlines.js","content":"<full new file>"}]}
```
````
- Full file content, not a patch. Max 5 files, 200 KB each (UTF-8 bytes). Summary: one line, at most 120 characters. No duplicate paths.
- Allowed paths (decision D10, `netlify/lib/allow-list.mjs`):
  - `public/**` **except** `public/_headers`, `public/_redirects`, `public/sw.js`, `public/js/auth.js`, `public/agents.html`, `public/js/agents.js`, `public/css/app.css` (D18), `public/js/pwa.js` (D19), any script directly inside `public/` (`public/*.js`, `*.mjs`, `*.cjs`, D19), any path starting `public/agents` (D19) and any vendored library (`vendor/`, `*.min.js`, `*.min.css`).
  - `knowledge/<your-own-agent-name>/**` only.
  - Rejected: case tricks (`public/_Headers`, `public/SW.js`), URL-encoding (`%2e%2e`), `.`/`..` segments, `//`, `\`, leading `/`, hidden files, control characters, anything outside `[A-Za-z0-9._/-]`, paths over 200 characters.
- Agents run only when `AGENTS_ENABLED` is exactly `"true"`. The server picks the model (`AGENT_MODEL` → agent's own → sonnet) and caps `max_tokens` at 2,500.
- Commit message: `agents(<agent-name>): <summary>` plus a trailer `Approved-by: <supabase user id>`.

## Approve flow
Browser shows the diff; Approve stays disabled until every diff has loaded (risky code, new `.js` files, changed lines with `<script`/`src=` and knowledge changes are flagged; localStorage is a note) → admin clicks Approve → POST `/api/agent-commit` `{agent, summary, files}` → server re-checks kill switch + role + allow-list + caps → for each file GET sha, PUT content to `main` (branch hard-coded, repo from `GITHUB_REPO`) → returns commit URLs → Netlify redeploys (about 1 minute).
