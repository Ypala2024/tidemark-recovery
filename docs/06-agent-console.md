# 6. The Agent Console (Agents page in the live app)

## What it does
1. Lists every agent in `.claude/agents/` with name, model, personality and knowledge folder.
2. The super admin chats with any agent. The function builds the system prompt from the agent file + its `knowledge/<agent>/` notes, and calls the Claude Messages API with that agent's model.
3. When the agent proposes a change, it returns a fenced ```` ```change ```` block of JSON: `{ "summary", "files": [{ "path", "content" }] }`. The page shows the diff. **Nothing is written until the admin clicks Approve.**
4. Approve → `/api/agent-commit` → GitHub Contents API commits each file to `main` → Netlify redeploys automatically.

## Claude API
- `POST https://api.anthropic.com/v1/messages`, headers `x-api-key`, `anthropic-version: 2023-06-01`, `content-type: application/json`.
- Body: `model`, `max_tokens`, `system`, `messages`.
- Model mapping for the console: `opus → claude-opus-5-5`, `sonnet → claude-sonnet-5-5`, `haiku → claude-haiku-4-5-20251001`. An env var `AGENT_MODEL` can force one model for all (cost control).
- Source: https://docs.claude.com/en/api/messages · https://docs.claude.com/en/docs/about-claude/models

## GitHub
- Read: `GET /repos/{owner}/{repo}/contents/{path}?ref=main` → `sha`, base64 `content`.
- Write: `PUT /repos/{owner}/{repo}/contents/{path}` with `{ message, content (base64), sha, branch }`.
- Token: **fine-grained PAT, only this repository, Contents: Read and write**, 90-day expiry.
- Source: https://docs.github.com/en/rest/repos/contents · https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens

## Security rules (in order; Ines, interview 4 and decision D10)
1. Every agent function verifies the Supabase access token (`GET {SUPABASE_URL}/auth/v1/user`) **and** that `profiles.role = 'super_admin'`, on every request, with no caching.
2. Secrets only in Netlify env vars; `/api/config` returns only the two public Supabase values.
3. Path allow-list, enforced on the server: agents may change only `public/**` (not `public/_headers`, `public/_redirects`, `public/sw.js`, `public/js/auth.js`, `public/agents.html`, `public/js/agents.js`, `public/css/app.css` or vendored libraries) and their **own** `knowledge/<agent>/**`. Never `netlify/`, `.claude/`, `supabase/`, `netlify.toml`. Case tricks, URL-encoding and `..` are rejected.
4. File size cap (200 KB) and at most 5 files per change; server-side model choice and `max_tokens` cap.
5. Simple rate limit per user (in-memory per function instance) + a low monthly spend limit in the Anthropic console.
6. Kill switch: agents run only when `AGENTS_ENABLED` is exactly `"true"`; anything else returns 503.

## Rollback runbook (Ines R12)
1. Set `AGENTS_ENABLED=false` and trigger a redeploy.
2. In Netlify → Deploys, publish the last good deploy (instant).
3. Revert the bad commits on `main`, otherwise the next push re-ships them.
4. If anything suggests theft, rotate `GITHUB_TOKEN` and `ANTHROPIC_API_KEY` and sign out all sessions in Supabase.
5. If `sw.js` was involved, ship a new `sw.js` with a new `CACHE` version (only through Claude Code; agents can't edit it).

## Time limits
Netlify synchronous functions have a **60-second** execution limit (docs: Functions overview, "Default deployment options"). A single agent reply with `max_tokens` ≈ 2,500 on sonnet fits. Long multi-agent jobs are out of scope for the console: they run in Claude Code.

Source: https://docs.netlify.com/build/functions/overview/ (retrieved 13 Dec 2026)
