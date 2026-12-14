# Expert roster (guide step 6)

**Decision:** Tidemark Recovery is a PWA on Netlify: static front end, Netlify Functions for the OpenFEMA, NWS, Claude and GitHub calls, Supabase only for login. No other servers.

## The team (13 agents)
| # | Agent (file) | One-line job |
|---|---|---|
| 1 | `orchestrator` | The only agent the owner talks to. Plans the work in waves, runs ready experts in parallel, passes results between them, has them review each other. |
| 2 | `agent-builder` (meta agent) | Builds, improves, retires and replaces agents and skills when they underperform. The boss of the roster. |
| 3 | `software-architect` | Owns structure, file layout, data flow and the decision records. |
| 4 | `openfema-nws-integrator` | Expert in the OpenFEMA and NWS APIs: queries, fields, caching, errors. |
| 5 | `florida-claims-expert` | Domain expert in Florida property-claim deadlines and FEMA Individual Assistance. Information, never legal advice. |
| 6 | `pwa-mobile-engineer` | Manifest, service worker, offline, install on iPhone and Android. |
| 7 | `security-engineer` | Secrets, auth checks, allow-lists, headers, rate limits. Reviews anything risky. |
| 8 | `agent-console-engineer` | The Agents page: Claude API chat and GitHub commits from Netlify Functions. |
| 9 | `supabase-auth-engineer` | Email + Google login, profiles table, RLS, super admin role. |
| 10 | `ui-designer-apple-liquid-glass` (**Sable**) | Apple-style "liquid glass" visual design: depth, blur, type, colour, contrast. |
| 11 | `ux-designer-apple-hig` (**Wren**) | Customer journey, flows, micro-interactions, Apple HIG. Uses 21st.dev / reactbits.dev ideas. |
| 12 | `qa-engineer` | Tests: unit, browser, phone layout, accessibility, offline. Release gate. |
| 13 | `netlify-engineer` | netlify.toml, functions config, env vars, headers, deploys. |

Optional roles considered and **not** added: a database engineer (no database beyond auth), a payments engineer (no payments in the proof of concept), a copywriter (Wren covers microcopy).

## Skills and who shares them
| Skill (`.claude/skills/…`) | What it standardises | Used by |
|---|---|---|
| `openfema-api` | Query, fields, IA logic, caching for OpenFEMA | integrator, claims-expert, architect, qa |
| `nws-alerts-api` | NWS alerts call, User-Agent, county filter, severity sort | integrator, qa |
| `florida-claim-deadlines` | The statute table and how to compute dates; disclaimer wording | claims-expert, ux, qa, orchestrator |
| `pwa-essentials` | Manifest, icons, service worker rules, install steps | pwa, netlify, qa |
| `netlify-functions-deploy` | v2 functions, netlify.toml, env vars, time limits, deploy steps | netlify, console, architect, integrator |
| `supabase-auth` | Client setup, OAuth, profiles + RLS, role checks | supabase, security, console |
| `agent-console-protocol` | Change-block format, allow-list, approve → commit flow | console, security, agent-builder, orchestrator |
| `secure-by-design` | Secrets, least privilege, validation, headers, rate limits | security, console, supabase, netlify |
| `liquid-glass-ui` | Glass tokens, contrast rules, type scale, motion | ui (Sable), ux (Wren) |
| `hig-ux-flows` | Journeys, empty/error states, microcopy, micro-interactions | ux (Wren), ui (Sable), qa |
| `qa-release-gate` | Test commands, phone viewport, a11y checks, pass criteria | qa, every builder before hand-off |
| `team-workflow` | How we hand off through the orchestrator, commit messages, push to main | everyone |
