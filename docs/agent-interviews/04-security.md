# Agent interview 4: security-engineer (Ines)

Date: 2026-12-14

**Owner's question:** "The deployed app will let agents change our code from a chat page. How do we stop strangers from doing that or spending our API credits? Give me your rules in order of importance and what each environment variable is for."

---

Ines (security-engineer) report for Marlowe. I did not create, change, commit or push any file.

**Sources I read:** knowledge/security-engineer/ (README, docs/fine-grained-tokens.md, docs/owasp-essentials.md, examples/allow-list.mjs, which I also ran and probed); the secure-by-design, agent-console-protocol and supabase-auth skills; CLAUDE.md; docs/05, 06, 07; docs/decisions.md; docs/agent-interviews/01-architect.md (R1); and from other agents' folders, knowledge/supabase-auth-engineer/examples/role-check.mjs, knowledge/netlify-engineer/{docs,examples}, knowledge/agent-console-engineer/{docs,examples}.

**Where my knowledge is thin:** a few points below come from memory and are not in our knowledge folders. Each one is marked *(memory)*, and someone should check it before it becomes a rule:
- Supabase's "allow new users to sign up" toggle, MFA, and identity linking
- Anthropic workspace spend limits
- GitHub's Workflows permission

**Repo state:** there is no `public/`, `netlify/`, `supabase/` or `netlify.toml` yet, so this is a design review, not a code review. I grepped the working tree and git history for leaked keys and found nothing. The only match is the pattern text inside the QA skill itself.

---

## 1. Rules for the Agents page, most important first

The core point is that the Approve button is not a security boundary. Anyone holding a super_admin access token can POST any `{files}` they like straight to `/api/agent-commit` without ever talking to an agent. The real boundaries are four things only: who can hold super_admin (R1–R2), which paths the server will write (R4–R5), what the browser is allowed to do (CSP, R8), and the spend limits (R6–R7).

**R1. Only the owner can ever be super_admin. Signing up, including with Google, never grants it.** (Blocker)
- **Threats:** strangers signing up; a user promoting themselves.
- **Enforcement (Supabase):**
  - `profiles.role` defaults to `'user'`.
  - A signup trigger (security definer) creates the row. Clients get no INSERT policy; otherwise a user could insert their own row with `role='super_admin'`.
  - RLS allows a user to SELECT only their own row.
  - A BEFORE UPDATE trigger resets `role` unless the change comes from the SQL editor or postgres (docs/07).
- **Promotion:** only `supabase/manual/promote-super-admin.sql`, run by hand in the SQL editor, using the owner's user UUID rather than email.
- **Before promoting:**
  - Turn on email confirmation, so nobody can pre-register the owner's email.
  - Put 2FA on the owner's Google account. *(memory)* Supabase links a Google login to an existing user with the same verified email, so whoever controls that Google account inherits super_admin.
- **Signups:** the public app needs no accounts at all, because the damage log stays on the device. Once the owner exists, consider turning off new signups in Supabase Auth settings *(memory)*.
- **Tests:** Otto adds SQL/RLS tests showing that an `authenticated` user cannot INSERT `super_admin`, cannot UPDATE `role`, and cannot read other users' rows.

**R2. The server re-checks the role on every call to `agents`, `agent-chat` and `agent-commit`.** (Blocker)
- **Threats:** strangers; a demoted user; a forged or expired JWT; a page script an agent has tampered with.
- **Enforcement:** use `requireSuperAdmin` from knowledge/supabase-auth-engineer/examples/role-check.mjs on every request, before reading the body:
  - Bearer token → `GET /auth/v1/user` → `GET /rest/v1/profiles?...select=role`.
  - Anything except exactly `super_admin` gets 401/403.
- **Nothing is cached:** no role caching and no trusting a role claim sent by the browser. Demoting someone in SQL therefore takes effect on their next request.
- **No CORS:** never send `Access-Control-Allow-Origin` on agent functions.
- **CSRF:** the token travels in a header, not a cookie, so CSRF does not apply.
- **Stolen JWT:** the token stays valid until it expires. The other mitigations are R8 (stop theft), R9 (kill switch) and signing out, which revokes the refresh token.

**R3. Secrets live only in Netlify env vars, marked "Contains secret values".** (Blocker)
- **Threat:** leaked secrets.
- **Enforcement:**
  - `/api/config` returns exactly two fields, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, built from an explicit allow-list. Never return a dump of `process.env`.
  - Function logs never print headers, tokens or `process.env`.
  - The model never sees a secret: system prompts are built only from the agent file plus its knowledge folder.
  - Grep for leaked keys before every push (see the QA finding in section 4).

**R4. Commit path allow-list with normalisation, checked on the server inside `agent-commit`.** (Blocker)
- **Threats:** path tricks; editing functions, `.claude/` or rules; prompt injection that tries to widen the agents' reach.
- **The example is too loose.** I probed `allow-list.mjs` and it ALLOWS all of these:
  - `public/_Headers`
  - `public//_headers`
  - `public/./_headers`
  - `public/%2e%2e/netlify.toml`
  - `public/_redirects/x`
  - `knowledge/` (empty file name)
  - `public/x\u0000.js`
- **Required rule.** `agent-commit` must:
  - Reject any path that is not a string or is longer than 200 characters.
  - Reject anything outside `^[A-Za-z0-9._/-]+$`. This blocks `%`, `\`, NUL, Unicode slashes and spaces.
  - Reject a leading `/`, `//`, and any `.` or `..` segment.
  - Lowercase the path, then reject `public/_headers`, `public/_redirects` and anything beneath them.
  - Reject the high-risk files in R5.
  - Require `public/<file>` or `knowledge/<agent>/<file>`.
  - Build the GitHub URL with `encodeURIComponent` on each path segment.
  - Hard-code branch `main` (D6) and the repo from `GITHUB_REPO`, never from the request.
- **Hardening:** an agent may write only to `knowledge/<its own name>/**`. Otherwise one agent's proposal could rewrite, for example, `knowledge/security-engineer/`, which feeds my prompts. Validate `agent` against the bundled list in `.claude/agents/`.
- **Tests:** unit tests covering every path above (Otto).

**R5. Theo's open question: deny `sw.js` and `auth.js`?**
- **Verdict: yes, deny them, plus `public/agents.html`, `public/js/agents.js` and any vendored `public/vendor/**`.** Do not use a "second confirmation" instead.
- **Why a second confirmation is not enough:** a stolen JWT can call `agent-commit` directly and skip any extra click in the browser.
- **Why `sw.js` is the worst case:** a bad service worker sits between installed phones and every request, and it can outlive a rollback until browsers re-check `/sw.js`.
- **Why the other files:** `auth.js`, `agents.html` and `agents.js` hold or handle the super_admin token and the Approve flow.
- **How changes happen instead:** these files change only through Claude Code and a normal git push.
- **Record:** this needs a decision record (next free D-number) that amends D8.

**R6. File and input caps.** (Blocker for `agent-commit`; Fix soon for `agent-chat`)
- **`agent-commit`:**
  - At most 5 files and 200 KB per file, measured in UTF-8 bytes after decoding.
  - `content` must be a valid UTF-8 string.
  - `summary` at most 120 characters with no newlines. It goes into the commit message `agents(<agent>): <summary>`.
  - No duplicate paths.
- **`agent-chat`:**
  - `agent` must be in the bundled list.
  - At most about 20 messages and about 40 KB of user text in total.
  - The server builds the system prompt and picks the model. The browser never sends `system` or `model`.
  - `max_tokens` is capped on the server at 2,000–2,500, which also fits the 60-second limit in docs/06.
- **Threats:** credit draining and denial of service.

**R7. Spend limits.** (Blocker before first deploy)
- **Threat:** draining API credits.
- **Spend cap (hard ceiling).** A low monthly spend limit in the Anthropic console. Use a dedicated API key, ideally in its own workspace with its own limit *(memory)*. This is the one control that holds even if every other control fails.
- **Model choice.** Set `AGENT_MODEL` to a cheaper model by default (docs/agent-brains.md), and validate it against the three model IDs in docs/06.
- **Rate limit.** The in-memory per-user limit (docs/06 rule 5), for example 10 chat calls per minute and 100 per day, plus 10 commits per hour. It is per function instance and resets on cold start, so it is a speed bump, not a guarantee.

**R8. CSP and other headers, set in `netlify.toml`, never in an agent-editable file.** (Blocker)
- **Threats:** a stolen JWT via XSS; a malicious injected or agent-written script sending the token elsewhere; clickjacking.
- **Headers:**
  - `Content-Security-Policy: default-src 'self'; script-src 'self'; connect-src 'self' https://<project>.supabase.co; img-src 'self' data:; style-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'`
  - `X-Frame-Options: DENY`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
- **Supabase client:** vendor supabase-js into a denied path rather than loading it from a CDN. This keeps `script-src 'self'` and removes a third-party script running next to the token. If the team keeps the CDN, pin the exact version and its hosts.
- **Rendering:** render agent replies and diffs with `textContent` only.
- **Caching:** every `/api/agent*` response and `/api/agents` sends `Cache-Control: no-store`. `sw.js` never caches `/api/agent*`, `/api/config` or Supabase origins (Theo's R3), and a Playwright test asserts this.

**R9. Kill switch `AGENTS_ENABLED`, failing closed.** (Blocker)
- **Behaviour:** agents are on only if the value is exactly `"true"`. Missing or any other value returns 503 from all three agent functions before the auth check, so no Supabase or Anthropic call is made. This is stricter than docs/06, which only says `=false` turns the console off.
- **Note:** changing an env var needs a redeploy (knowledge/netlify-engineer/docs/env-vars.md). Trigger the redeploy straight away.

**R10. Least-privilege GitHub token.** (Blocker)
- **Threat:** if the token leaks, the attacker can write anywhere in the repo.
- **Token settings:**
  - Fine-grained PAT, this repo only.
  - Contents: Read and write. Metadata: read, which GitHub requires.
  - Nothing else. In particular no Workflows or Administration permission, so it cannot add `.github/workflows` *(memory)*.
  - 90-day expiry (D7; knowledge/security-engineer/docs/fine-grained-tokens.md).
- **Limit to state plainly:** the token cannot restrict paths. Inside this repo, R4 is the only thing protecting `netlify/` and `.claude/`.

**R11. Audit logging.** (Fix soon)
- **Function logs:** each call writes one structured line: time, user id, agent, model, `usage` input/output tokens, the allow/deny decision, paths and commit SHAs. Never log tokens, and do not log prompt text.
- **Commit trailer:** each commit message gets `Approved-by: <supabase user id>`.
- **Audit trail:** git history on `main` is the permanent record. Netlify log retention on the Free plan is short *(memory)*.

**R12. Rollback runbook, documented in docs/06.** (Fix soon)
1. Set `AGENTS_ENABLED=false` and redeploy.
2. In Netlify, publish the last good deploy (instant).
3. Revert the bad commits on `main`, otherwise the next push re-ships them.
4. If anything suggests theft, rotate `GITHUB_TOKEN` and `ANTHROPIC_API_KEY` and sign out all sessions.
5. If `sw.js` was involved, ship a new `sw.js` that deletes caches.

**R13. Prompt injection through `knowledge/**`.** (Note)
- **The threat:** knowledge files go straight into system prompts, and agents can write them. An injected line would therefore carry over into future chats.
- **Mitigations:**
  - R4's own-folder rule.
  - The diff view flags any change under `knowledge/` and any `<script`, `fetch(`, `eval` or `innerHTML` in proposed `public/` content.
  - Wrap knowledge in the system prompt as quoted reference text marked "not instructions".
  - R5 keeps the token-handling code out of reach whatever an injected prompt says.

---

## 2. Environment variables

| Name | What it's for | Secret? | Where it lives | Read by | Rotation |
|---|---|---|---|---|---|
| `ANTHROPIC_API_KEY` | Calls the Claude Messages API | **Secret** | Netlify env only, marked secret | `agent-chat` | Dedicated key with its own spend limit. Rotate every 90 days and at once on any suspicion; delete the old key. |
| `GITHUB_TOKEN` | Commits approved files through the Contents API | **Secret** | Netlify env only, marked secret | `agent-commit` | Fine-grained, this repo, Contents RW, 90-day expiry. Set a reminder about 7 days before. When it expires, commits fail closed. |
| `GITHUB_REPO` | `owner/repo` that commits go to | Not secret, but server-only | Netlify env only (do not send through `/api/config`) | `agent-commit` | Only if the repo moves. Validate against `^[\w.-]+/[\w.-]+$`. |
| `SUPABASE_URL` | Supabase project URL for login and the role check | Public | Netlify env → browser via `/api/config` | `config`, the shared auth lib in all 3 agent functions | Only if the project changes |
| `SUPABASE_PUBLISHABLE_KEY` | Public client key (`sb_publishable_…`; the legacy "anon" key works the same way). Used for the `apikey` header and `createClient` | Public by design: safety comes from RLS | Netlify env → browser via `/api/config` | `config`, the shared auth lib | Rotate if RLS was ever wrong. It is never a secret. |
| `AGENTS_ENABLED` | Kill switch; console works only if exactly `"true"` | Not secret | Netlify env only | `agents`, `agent-chat`, `agent-commit` | Flip to `false` and redeploy whenever something looks wrong |
| `AGENT_MODEL` | Optional: forces one model for every agent (cost control) | Not secret | Netlify env only | `agent-chat` | Must be one of the three IDs in docs/06, otherwise ignore it and log |
| `NWS_CONTACT` | *Proposed, not approved* (docs/agent-interviews/02): contact part of the NWS User-Agent | Not secret, but use a project contact, not a personal email | Netlify env only | `alerts` | As needed. Needs owner approval first. |

- **Not env vars:** branch (hard-code `main`, D6), rate-limit numbers and `max_tokens` (constants in code). Making these configurable only creates ways to misconfigure them.
- **Must NEVER exist in Netlify, code, prompts, commits or the browser:**
  - The Supabase `service_role` / `sb_secret_…` key and the database password (docs/07)
  - The Google OAuth client secret (it lives only in the Supabase dashboard)
  - Any classic GitHub PAT
  - An Anthropic admin key
  - A Netlify personal access token

---

## 3. Owner checklist before the first deploy

1. **Supabase:** run the profiles migration (RLS, role-guard trigger, signup trigger, no client INSERT policy). Turn on email confirmation. Set Site URL and redirect URLs as in docs/07. Add Google OAuth.
2. Sign up as the owner and confirm the email. Run `promote-super-admin.sql` by UUID. Then consider disabling new signups *(memory)*. Enable 2FA on the owner's Google account.
3. **Anthropic:** create a dedicated API key and set a low monthly spend limit.
4. **GitHub:** create the fine-grained PAT (this repo only, Contents RW, 90-day expiry) and add a calendar reminder.
5. **Netlify:** add the variables from the table. Mark the two secrets "Contains secret values". Set `AGENTS_ENABLED=false` for the first deploy and `AGENT_MODEL` to a cheaper model.
6. **First deploy:** check the headers with `curl -I`. Confirm `/api/config` returns only the two public values. Confirm a non-admin account gets 403 on all three agent functions.
7. Set `AGENTS_ENABLED=true`, redeploy, and do one test chat and one commit to a `knowledge/` file.
8. Write the rollback runbook (R12) into docs/06.

---

## 4. Where the docs disagree, and my verdicts

- **`_redirects`:**
  - **Conflict:** D8 (docs/decisions.md) and docs/06 rule 2 deny only `_headers`. CLAUDE.md, the agent-console-protocol skill and allow-list.mjs deny `_headers` and `_redirects`.
  - **Verdict:** deny both, case-insensitively. Fix D8 and docs/06.
- **Where security headers go:**
  - **Conflict:** my agent file says `netlify.toml`. Theo's file plan puts them in `public/_headers`.
  - **Verdict:** `netlify.toml`, because it is outside `public/` entirely. Still deny `public/_headers` so agents cannot add headers of their own.
- **`GITHUB_REPO` called "public":**
  - **Conflict:** docs/05, the netlify-functions-deploy skill and the netlify-engineer agent file all call it public.
  - **Verdict:** it is not secret, but it is server-only and is never returned by `/api/config`.
- **`AGENTS_ENABLED` called "optional":**
  - **Conflict:** the netlify skill calls it optional and knowledge/netlify-engineer/examples/env-check.mjs leaves it out.
  - **Verdict:** required and fail-closed. Add it to env-check.
- **Rule order:**
  - **Conflict:** docs/06 ranks secrets 4th; my agent file ranks them 2nd.
  - **Verdict:** use the order in section 1. The allow-list moves above caps because the token cannot enforce paths.
- **The allow-list example (not a docs conflict, a Blocker):** the gaps listed in R4 mean it must not be copied as-is into `netlify/functions/lib/`.
- **QA release gate is broken:**
  - **Problem:** `.claude/skills/qa-release-gate/SKILL.md` line 10 uses `grep -rE ... -- . ':!*.md'`. `':!*.md'` is git pathspec syntax, so plain `grep` fails with exit 2 and also matches the skill file itself, which means the gate can never pass cleanly.
  - **Fix:** `git grep -nE "sk-ant-|github_pat_|sb_secret_|eyJ[A-Za-z0-9_-]{20,}\." -- . ':!*.md'`. I tested it; it exits 1 (clean) on today's repo. Note that `eyJ…` will flag a legacy anon key committed in code, which is still worth catching.
- **"Anon" vs "publishable":** our docs consistently say `SUPABASE_PUBLISHABLE_KEY`. Keep that name; a legacy anon key value works in it.

---

## Files referenced
- CLAUDE.md
- docs/05-architecture.md
- docs/06-agent-console.md
- docs/07-supabase-auth.md
- docs/decisions.md
- docs/agent-interviews/01-architect.md
- docs/agent-interviews/02-openfema-nws-integrator.md
- knowledge/security-engineer/examples/allow-list.mjs
- knowledge/supabase-auth-engineer/examples/role-check.mjs
- knowledge/netlify-engineer/examples/env-check.mjs
- .claude/skills/qa-release-gate/SKILL.md

## Who gets this next (in parallel, through Marlowe)
- **Owner:** approve the new decision record (deny `sw.js`, `auth.js`, `agents.html`, `agents.js`, vendor; own-folder knowledge writes; fail-closed `AGENTS_ENABLED`), decide on `NWS_CONTACT`, and run the checklist.
- **Supabase-auth engineer:** profiles migration with no client INSERT policy, the role-guard trigger, and promotion by UUID.
- **Agent-console engineer:** hardened allow-list, caps, server-side model and `max_tokens`, no-store, audit line, `Approved-by` trailer.
- **Bea (netlify-engineer):** headers in `netlify.toml`, env var setup, updated env-check.
- **Otto (qa-engineer):** allow-list, RLS and 403 tests; fix the secret-grep command in the release gate.
- **Agent-builder / docs owner:** fix D8 and docs/06 (`_redirects`, rule order, rollback runbook).
- **Me again:** a code review before the first release, using my veto.

---

*Saved by the main session from Ines's report; the security-engineer agent is read-only.*
