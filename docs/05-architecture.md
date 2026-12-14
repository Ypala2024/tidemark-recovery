# 5. Architecture

```
Phone / browser ── static files (public/) served by Netlify CDN
   │  service worker (offline shell)
   │
   ├── /api/fema?fips=111  ──► Netlify Function fema.mjs ──► OpenFEMA API
   ├── /api/alerts?fips=111 ─► Netlify Function alerts.mjs ─► api.weather.gov
   ├── /api/config  ───────► public Supabase URL + publishable key (from env)
   │
   └── Agents page (super_admin only, Supabase login)
        ├── /api/agents        list agents (from .claude/agents, bundled)
        ├── /api/agent-chat    ──► Claude Messages API (ANTHROPIC_API_KEY)
        └── /api/agent-commit  ──► GitHub Contents API (GITHUB_TOKEN) ──► Netlify auto-redeploy
```

- **No database for the damage log.** It stays on the phone (localStorage) and is exported/printed; claim evidence never leaves the user's device. Simpler, private, free.
- **Supabase is only for login and the role.**
- **Secrets only in Netlify env vars:** `ANTHROPIC_API_KEY`, `GITHUB_TOKEN`. Public: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `GITHUB_REPO`.
- Functions use the v2 format (`export default async (req) => Response`, `export const config = { path }`).
- Agent files and knowledge are bundled into functions with `included_files` in `netlify.toml`.

Sources: https://docs.netlify.com/build/functions/get-started/ · https://docs.netlify.com/build/functions/optional-configuration/ (retrieved 13 Dec 2026)
