# Agent interview 1: software-architect (Theo)

Date: 2026-12-14

**Owner's question:** Read docs/ and docs/expert-roster.md. Draw the Tidemark Recovery architecture as a simple text diagram (browser, service worker, Netlify Functions, OpenFEMA, NWS, Claude API, GitHub, Netlify redeploy, Supabase), list the folders and files you would create, and name the three biggest risks with how you would reduce each one.

---

Theo (software-architect) report for Marlowe. I didn't write or change any files.

**What I read:** CLAUDE.md, README.md, all of docs/ (01–08, decisions.md, expert-roster.md, agent-brains.md), knowledge/software-architect/ (README, docs/netlify-functions-overview.md, examples/architecture.txt), plus the skills and peer examples the design depends on: agent-console-protocol, pwa-essentials, secure-by-design, florida-claim-deadlines, knowledge/security-engineer/examples/allow-list.mjs, knowledge/supabase-auth-engineer/examples/role-check.mjs, knowledge/netlify-engineer/docs/netlify-toml.md, knowledge/pwa-mobile-engineer/docs/service-worker.md.

**Where the docs and the brief disagree (I follow the knowledge and docs):**
- **Damage log storage.** The brief says "localStorage/IndexedDB", but D3 in docs/decisions.md and docs/05 say localStorage only. If the log stores photos, localStorage (about 5 MB) will run out of space. Moving to IndexedDB needs a decision record (amend D3) first. It still stays on the device.
- **_redirects.** CLAUDE.md and the allow-list.mjs example block both `public/_headers` and `public/_redirects`, but D8 and docs/06 rule 2 only mention `_headers`. Use the stricter CLAUDE.md rule and fix D8 and docs/06.

## 1. Architecture diagram

```
 ============================ CLIENT (untrusted) ==============================
  Phone / browser: PWA pages (index, deadlines, damage log, agents)
   |  localStorage (D3; IndexedDB only if D3 is amended): damage log, never sent
   |  Supabase JS session: JWT (access token) in browser storage
   |  public values only: SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY
   |
   |  fetch()                                    static GET
   v                                                 ^
  Service worker (public/sw.js)                      |
   | precache app shell, /offline.html          Netlify CDN (publish = public/)
   | /api/fema, /api/alerts: network-first,          ^
   |   cached copy shown with "last updated"         |  redeploy (~1 min)
   | NEVER caches /api/agent*, /api/config, Supabase |
   v                                                 |
 ============== SERVER (Netlify Functions, v2, 60 s limit) ====================
   |                                                 |
   |-- GET /api/fema?fips=111 --> fema.mjs --county OData query--> OpenFEMA DDS v2
   |      <-- JSON {declarations, iaOpen, lastIAFilingDate}, max-age=600 <-- JSON
   |
   |-- GET /api/alerts?fips=111 -> alerts.mjs --User-Agent--> api.weather.gov
   |      <-- JSON alerts (SAME 012111 filter, severity sort) <-- GeoJSON
   |
   |-- GET /api/config ---------> config.mjs --> {SUPABASE_URL, PUBLISHABLE_KEY}
   |
   |-- Bearer JWT --> agents.mjs        (lists bundled .claude/agents)
   |-- Bearer JWT + messages --> agent-chat.mjs
   |        |-- x-api-key [ANTHROPIC_API_KEY] --system+messages--> Claude API
   |        <-- reply + ```change``` block (JSON) <-- text
   |-- Bearer JWT + {agent,summary,files} --> agent-commit.mjs
   |        allow-list + 5 files / 200 KB caps
   |        |-- [GITHUB_TOKEN] GET sha / PUT base64 --> GitHub Contents API (main)
   |                                                      |  push to main
   |                                                      +--> Netlify build ----^
   |
   |  every agent* function: JWT --> Supabase /auth/v1/user --> user.id
   |                         --> /rest/v1/profiles?id=eq.<id>&select=role
   |                         <-- role == 'super_admin' ? 200 : 401/403
   v
  Supabase: Auth (email + Google OAuth) issues the JWT;
            profiles(id, email, role user|super_admin), RLS, trigger blocks role change
 ==============================================================================
  Secrets ONLY in Netlify env: ANTHROPIC_API_KEY, GITHUB_TOKEN.
  Kill switch: AGENTS_ENABLED=false.  Never: the service_role key anywhere.
```

## 2. Files and folders

Glob shows `.claude/`, `docs/`, `knowledge/`, `CLAUDE.md` and `README.md` already exist. `public/`, `netlify/`, `supabase/`, `tests/`, `netlify.toml` and `package.json` do not.

```
tidemark-recovery/
├── CLAUDE.md, README.md                  EXISTS  rules / repo intro
├── netlify.toml                          NEW     publish=public, functions dir, included_files, headers (CSP etc.)
├── package.json                          NEW     test scripts (node --test, playwright); no runtime deps
├── .claude/agents/*.md (13)              EXISTS  subagents (agents may NOT edit)
├── .claude/skills/*/SKILL.md (12)        EXISTS  shared skills
├── docs/ 01-08, decisions, roster, brains EXISTS  research + decisions (add D10 for IndexedDB if wanted)
├── knowledge/<agent>/ (13)               EXISTS  per-agent notes; agent-editable
├── public/                               NEW     static app (agent-editable except the two files below)
│   ├── index.html                        home: county picker, FEMA status, alerts
│   ├── deadlines.html                    claim clock with statute + disclaimer
│   ├── damage-log.html                   room-by-room log, print/PDF
│   ├── agents.html                       super_admin console (sign-in gate)
│   ├── offline.html                      offline fallback
│   ├── manifest.webmanifest              install metadata
│   ├── sw.js                             service worker (versioned CACHE)
│   ├── _headers                          security headers (agents blocked)
│   ├── _redirects                        routing (agents blocked)
│   ├── icons/ 180, 192, 512, maskable-512 PNGs
│   ├── css/app.css                       liquid-glass tokens, contrast-safe
│   └── js/
│       ├── app.js                        county picker, /api/fema + /api/alerts rendering (textContent only)
│       ├── counties.js                   67 FL counties -> 3-digit FIPS
│       ├── deadlines.js                  pure date maths (calendar months, clamp)
│       ├── damage-log.js                 local storage CRUD + print view
│       ├── auth.js                       supabase-js client from /api/config
│       └── agents.js                     chat UI, diff view, Approve -> agent-commit
├── netlify/functions/                    NEW     (agents may NOT edit)
│   ├── fema.mjs                          OpenFEMA proxy, IA logic, 10-min cache, 502 {error,source}
│   ├── alerts.mjs                        NWS proxy, User-Agent, SAME filter, severity sort
│   ├── config.mjs                        public Supabase URL + publishable key
│   ├── agents.mjs                        list bundled agent files (role-checked)
│   ├── agent-chat.mjs                    Claude single turn, capped max_tokens
│   ├── agent-commit.mjs                  allow-list, caps, GitHub GET sha/PUT
│   └── lib/
│       ├── auth.mjs                      requireSuperAdmin (from role-check.mjs)
│       ├── allow-list.mjs                path rules (from allow-list.mjs)
│       ├── change-block.mjs              parse/validate ```change``` JSON
│       ├── rate-limit.mjs                per-user in-memory limiter + AGENTS_ENABLED switch
│       └── fema-rules.mjs                pure IA-open / grouping logic (testable)
├── supabase/                             NEW     (agents may NOT edit)
│   ├── schema.sql                        profiles table, RLS, role-guard trigger, signup trigger
│   └── manual/promote-super-admin.sql    one-time owner promotion
└── tests/                                NEW
    ├── unit/deadlines.test.mjs           statute maths, month clamping, status buckets
    ├── unit/fema-rules.test.mjs          per-county row, null lastIAFilingDate, grouping
    ├── unit/allow-list.test.mjs          traversal, _headers/_redirects, .claude/, netlify/
    ├── unit/change-block.test.mjs        malformed JSON, >5 files, >200 KB
    ├── unit/auth.test.mjs                401/403/200 with fake fetch
    └── e2e/*.spec.mjs                    Playwright: 390 px home, mocked /api, log survives reload, agents gate, offline
```

Note: shared server helpers go in `netlify/functions/lib/`. Files in a subfolder are not treated as separate function endpoints unless named `index` or after the folder. Bea should confirm this against the Netlify docs; it is not yet in our knowledge folder.

## 3. Top 3 risks and mitigations

**R1. The Agents page becomes a way to take over the live app (highest).** It commits straight to `main` (D6), and `public/**` includes `sw.js` and every page script. A bad or prompt-injected change could ship a script that reads the Supabase JWT or breaks the service worker for every installed phone. `knowledge/**` is fed back into system prompts, so an injected instruction there would persist across sessions.
- `agent-commit` re-checks the role and the allow-list on the server, never trusting the browser. Also normalise paths: reject `..`, a leading `/`, `\`, `//`, case variants of `_headers`/`_redirects`, and non-UTF-8 content. Unit-test all of these.
- Treat `public/sw.js` and `public/js/auth.js` as high-risk. Either add them to the deny list or require a second confirmation. This needs Ines and a decision record. A strict CSP in `_headers` (no inline script, connect-src limited to self plus the Supabase origin) stops an injected script from sending tokens elsewhere.
- The fine-grained token covers this repo only, with Contents read/write and a 90-day expiry (D7). Keep the low Anthropic spend cap, the per-user rate limit and the `AGENTS_ENABLED=false` kill switch. Document the Netlify "publish previous deploy" rollback in docs/06.

**R2. Wrong or stale FEMA or deadline information costs someone their claim.**
- FEMA help is per county (docs/02: one disaster gave Volusia individual help but Indian River and Putnam public assistance only). Base "open" only on the user's county row, or a statewide `000` row with IA. A null `lastIAFilingDate` should read "open, FEMA has not set a deadline yet", not a made-up date. All of this lives in pure `fema-rules.mjs` with tests built from the real sample.
- Deadlines use calendar months with clamping. Every one shows its statute, the "2025 Florida Statutes" label and the disclaimer. The date of loss is entered by the user (landfall or NOAA date), never guessed. Celeste reviews any change to `deadlines.js`. Because `public/js/deadlines.js` is agent-editable, any commit touching it must pass `tests/unit/deadlines.test.mjs` before it can be approved. Today there is no CI gate; that needs to be added or decided.
- Validate fips as 3 digits. On upstream error return 502 `{error, source}` and show it as "couldn't reach FEMA", never as "not declared". Show the FEMA citation and non-endorsement line.

**R3. Offline cache serves old or private responses.**
- Bump the `CACHE` version on every release, and have `activate` delete old caches. Update when the user next opens the app, not mid-session, so the code they run is consistent.
- `/api/fema` and `/api/alerts` are network-first. The cached fallback always shows "last updated <time>" and a "you are offline" banner. Expired alerts (`ends`/`expires` in the past) are hidden even when they come from cache.
- Never cache `/api/agent*`, `/api/config` or any Supabase origin; a Playwright offline test asserts this. Keep `max-age=600` (10 minutes) on the FEMA response so CDN and browser caching stay within FEMA's roughly 20-minute refresh.

Also noted: NWS requires a User-Agent with a contact (docs/03). Put it in an env var rather than hard-coding a personal email.

## Who gets this next (run in parallel)
- **Ines (security-engineer):** review R1, the CSP, and whether `sw.js` and `auth.js` should be denied to agents. Fix the `_redirects` wording in D8 and docs/06.
- **Bea (netlify-engineer):** netlify.toml, `_headers`, env vars, and confirm the `functions/lib/` bundling behaviour.
- **Dale (openfema-nws-integrator) and Celeste (florida-claims-expert):** `fema-rules.mjs` and `deadlines.js` (R2).
- **Nico (pwa-mobile-engineer):** `sw.js` strategy (R3). If the log will hold photos, draft decision D10 (IndexedDB) for the owner to approve.
- **Otto (qa-engineer):** the tests/ plan above, run as the release gate after the builders finish.

Files referenced: CLAUDE.md, docs/05-architecture.md, docs/06-agent-console.md, docs/decisions.md, docs/02-openfema-api.md, docs/04-pwa.md, docs/07-supabase-auth.md, knowledge/software-architect/examples/architecture.txt, knowledge/security-engineer/examples/allow-list.mjs, knowledge/supabase-auth-engineer/examples/role-check.mjs
