# Tidemark Recovery

After the storm, for Florida homeowners: **is FEMA help open in my county, what weather alerts are active, what deadlines are running on my insurance claim**, plus a room-by-room **damage log** to print for the adjuster. An installable PWA on Netlify, built for ISM 6427 (FAU) by Yogith Pala with a 13-agent AI team. Companion to [Tidemark](https://github.com/Ypala2024/tidemark).

**Live app: https://tidemark-recovery.netlify.app**

| Page | What it does |
|---|---|
| `/` Home | Pick one of 67 Florida counties (remembered on the device). **FEMA help** card (`/api/fema`, OpenFEMA Disaster Declarations Summaries v2) says whether individual help is open, the disaster, and the last day to apply, with links to the FEMA disaster page and DisasterAssistance.gov. **Weather alerts now** (`/api/alerts`, api.weather.gov). |
| `/claim.html` Claim clock | Landfall date, date reported, optional proof-of-loss and estimate dates → every deadline with status chip (done / passed / soon / upcoming / waiting on a date), statute and disclaimer. Add to calendar (.ics). |
| `/log.html` Damage log | Rooms, items, description, value, photo taken yes/no. **localStorage only, no photos**, totals, Print / Save as PDF. |
| `/agents.html` Agent Console | super_admin only. Lists the 13 agents; chat through `/api/agent-chat`; proposed changes show as a diff; nothing is committed until you click **Approve** (`/api/agent-commit` → GitHub → Netlify redeploys). |
| `/how.html`, `/resources.html` | How the team built it; every official source. |

Deadlines are general information, not legal advice; each one shows its statute (2025 Florida Statutes).

## Layout
```
public/                static app (HTML, css/app.css, js/*.js, sw.js, manifest, icons)
netlify/functions/     fema, alerts, config, agents, agent-chat, agent-commit (v2 functions)
netlify/lib/           shared server code (rules, allow-list, auth, change-block parser)
supabase/              migrations/001_profiles.sql, manual/promote-super-admin.sql
tests/                 unit/ (node:test), e2e/ (Playwright, 390 px phone, mocked APIs), serve.mjs
docs/                  research, interviews, decisions.md, build-report.md
.claude/, knowledge/   the agent team, skills and knowledge folders
```

## Run and test locally
```bash
npm test                 # unit tests (node:test, no dependencies)
npm run test:e2e         # phone-size browser check; needs Playwright + Chromium installed
npm run check:secrets    # leaked-key scan
npm run serve            # http://127.0.0.1:8888 with mocked /api/* (no network needed)
```
With the Netlify CLI, `netlify dev` runs the real functions (set env vars in `.env`, never commit it).

## Deploy to Netlify
1. **Netlify:** Add new project → Import from GitHub → this repo, branch `main`. Build settings come from `netlify.toml` (publish `public`, functions `netlify/functions`, nothing to build).
2. **Environment variables** (Project configuration → Environment variables). Mark the two secrets **Contains secret values**:

| Name | Value | Kind |
|---|---|---|
| `SUPABASE_URL` | `https://<project>.supabase.co` | public (sent to the browser by `/api/config`) |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` (or the legacy anon key) | public (RLS protects data) |
| `GITHUB_REPO` | `Ypala2024/tidemark-recovery` | server only |
| `ANTHROPIC_API_KEY` | a dedicated key with a low monthly spend limit | **secret** |
| `GITHUB_TOKEN` | fine-grained PAT: this repo only, Contents read/write, 90-day expiry | **secret** |
| `AGENTS_ENABLED` | `false` for the first deploy, then exactly `true` | kill switch (anything but `true` = off) |
| `AGENT_MODEL` | optional: `haiku`, `sonnet` or `opus` forces one model for every agent | server only |
| `NWS_CONTACT` | a project contact for the NWS User-Agent (e.g. a team email or GitHub URL) | server only |

   Never set the Supabase secret / service_role key, the Google client secret or any classic token anywhere in this app.
3. **Deploys → Trigger deploy** after any env var change.
4. **Supabase** (SQL Editor): run `supabase/migrations/001_profiles.sql`. Authentication → Sign In / Providers: keep email confirmation on. URL Configuration: Site URL = your Netlify URL; redirect URLs `https://<site>.netlify.app/**` and `http://localhost:8888/**`.
5. **Google login:** Google Cloud Console → Credentials → OAuth client (Web). Authorised redirect URI = the callback URL shown on Supabase's Google provider page (`https://<project>.supabase.co/auth/v1/callback`). Paste the client ID and secret into Supabase → Providers → Google (the secret lives only there).
6. **Become super admin:** sign up on `/agents.html`, confirm the email, copy your User UID from Supabase → Authentication → Users, paste it into `supabase/manual/promote-super-admin.sql` and run it. Then consider turning off new sign-ups.
7. **Check:** `curl -I https://<site>/` shows the CSP and other headers; `/api/config` returns only the two public values; a non-admin account gets 403 on `/api/agents`. Then set `AGENTS_ENABLED=true`, redeploy, and try one chat.

**Supabase JS from jsDelivr** is pinned to `@supabase/supabase-js@2.120.0` with an SRI hash computed from the npm package. To verify: `curl -s https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js | openssl dgst -sha384 -binary | openssl base64 -A` must match the `integrity` in `public/agents.html`. If you use a custom Supabase domain, add it to `connect-src` in `netlify.toml`.

**CSP scope (F1):** every page gets `script-src 'self'`. Only `/agents.html` (and `/agents`) may also load the one pinned jsDelivr file, through its own exact-path header block in `netlify.toml`. Each HTML page has exactly one CSP block, so a looser CSP never gets intersected with a strict one. There is no CSP on `/*`; a new page needs its own block.

## Security in one paragraph
Only `super_admin` can use the Agents page and every agent function re-checks the token and role on the server. Agents may change only `public/**` (not `_headers`, `_redirects`, `sw.js`, `js/auth.js`, `agents.html`, `js/agents.js`, `css/app.css` or vendored libraries) and their own `knowledge/<agent>/` folder; the allow-list rejects case tricks, URL-encoding and `..`. The server picks the model and caps reply length. Rollback runbook: `docs/06-agent-console.md`. Decisions: `docs/decisions.md`.

## Data sources
FEMA OpenFEMA Disaster Declarations Summaries v2 (this product uses the FEMA OpenFEMA API but is not endorsed by FEMA) · National Weather Service API · Florida Statutes §627.70131 and §627.70132 (2025).
