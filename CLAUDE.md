# CLAUDE.md: Tidemark Recovery

## What this is
A mobile-friendly, installable web app (PWA) on Netlify for Florida homeowners **after** a storm: is FEMA help open in my county, what weather alerts are active, what deadlines are running on my insurance claim, and a room-by-room damage log to print for the adjuster. Companion to Tidemark (Ypala2024/tidemark). Built for ISM 6427 (FAU), End of Term Project, by Yogith Pala with an AI agent team.

## The team
13 project subagents in `.claude/agents/`, 12 shared skills in `.claude/skills/`, one knowledge folder per agent in `knowledge/<agent>/`. Roster: `docs/expert-roster.md`. Brains and personalities: `docs/agent-brains.md`.

## How the team works
- **Talk to the orchestrator (Marlowe).** It plans the work in waves and **runs independent experts in parallel**, then has them review each other in parallel.
- **Agents hand work to each other only through the orchestrator.** Each expert returns its result to Marlowe and names who should get it next.
- Every agent reads its knowledge folder before answering and prefers it over memory.
- Push finished work to `main`; Netlify deploys from `main`.

## Hard rules
- Secrets (`ANTHROPIC_API_KEY`, `GITHUB_TOKEN`) live only in Netlify environment variables. Never in code, prompts, commits or the browser.
- Only the Supabase `super_admin` role can use the Agents page; every agent function re-checks it on the server.
- Agents may change only `public/**` (not `_headers`/`_redirects`) and `knowledge/**` from the Agents page.
- Deadlines are information, not legal advice; each shows its statute.
- The damage log stays on the user's device.

## Layout
`public/` static app · `netlify/functions/` API · `supabase/` SQL · `tests/` · `docs/` research and decisions.
