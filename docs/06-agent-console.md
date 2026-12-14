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

## Security rules (in order)
1. Every agent function verifies the Supabase access token (`GET {SUPABASE_URL}/auth/v1/user`) **and** that `profiles.role = 'super_admin'`.
2. Path allow-list: agents may change only `public/**` (not `public/_headers`) and `knowledge/**`. Never `netlify/`, `.claude/`, `supabase/`, `netlify.toml`.
3. File size cap (200 KB) and at most 5 files per change.
4. No secrets in the browser; keys only in Netlify env vars.
5. Simple rate limit per user (in-memory per function instance) + a low monthly spend limit in the Anthropic console.
6. Kill switch: env `AGENTS_ENABLED=false` turns the console off.

## Time limits
Netlify synchronous functions have a **60-second** execution limit (docs: Functions overview, "Default deployment options"). A single agent reply with `max_tokens` ≈ 2,500 on sonnet fits. Long multi-agent jobs are out of scope for the console: they run in Claude Code.

Source: https://docs.netlify.com/build/functions/overview/ (retrieved 13 Dec 2026)
