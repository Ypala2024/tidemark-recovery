---
name: netlify-functions-deploy
description: How we write and deploy Netlify Functions and configure netlify.toml. Use for any function, env var, header or deploy change.
---

# netlify-functions-deploy

- Functions v2 in `netlify/functions/*.mjs`: `export default async (req, context) => new Response(...)` and `export const config = { path: "/api/<name>" }`.
- `netlify.toml`: `[build] publish = "public"`, `[functions] directory = "netlify/functions"`, `included_files = [".claude/agents/**", "knowledge/**"]`.
- Read env with `Netlify.env.get("NAME")` or `process.env.NAME`.
- Sync function limit **60 s**: keep Claude calls single-turn with capped `max_tokens`.
- Env vars: public `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `GITHUB_REPO`; secret `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`; optional `AGENT_MODEL`, `AGENTS_ENABLED`.
- After changing env vars: Deploys → Trigger deploy.
