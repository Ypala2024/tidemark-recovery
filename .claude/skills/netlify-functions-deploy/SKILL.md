---
name: netlify-functions-deploy
description: How we write and deploy Netlify Functions and configure netlify.toml. Use for any function, env var, header or deploy change.
---

# netlify-functions-deploy

- Functions v2 in `netlify/functions/*.mjs`: `export default async (req, context) => new Response(...)` and `export const config = { path: "/api/<name>" }`.
- `netlify.toml`: `[build] publish = "public"`, `[functions] directory = "netlify/functions"`, `included_files = [".claude/agents/**", ".claude/skills/**", "knowledge/**"]`. Security headers (CSP etc.) live here (D15). Shared code lives in `netlify/lib/` (D17).
- Read env with `Netlify.env.get("NAME")` or `process.env.NAME`.
- Sync function limit **60 s**: keep Claude calls single-turn with capped `max_tokens`.
- Env vars: public (sent to the browser by `/api/config`) `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`; server-only `GITHUB_REPO`, `NWS_CONTACT`; secret `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`; **required kill switch** `AGENTS_ENABLED` (agents run only when exactly `"true"`); optional `AGENT_MODEL` (`opus`/`sonnet`/`haiku`).
- After changing env vars: Deploys → Trigger deploy.
