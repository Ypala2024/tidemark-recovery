// POST /api/agent-commit {agent, summary, files} → commit approved files to main via the
// GitHub Contents API. Role and allow-list are re-checked here; the browser is never trusted.
import { agentsEnabled, agentsOff, json, env, NO_STORE, readJson, audit } from "../lib/http.mjs";
import { requireSuperAdmin } from "../lib/auth.mjs";
import { findRoot, loadAgents } from "../lib/agents-registry.mjs";
import { validateChange } from "../lib/change-block.mjs";
import { createLimiter, HOUR } from "../lib/rate-limit.mjs";

const BRANCH = "main"; // decision D6: hard-coded, never from the request
const REPO = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
// 5 files x 200 KB, with room for JSON escaping (N4).
export const MAX_BODY = 2_200_000;
const defaultLimiter = createLimiter([{ windowMs: HOUR, max: 10 }]);

export const contentsUrl = (repo, path) =>
  `https://api.github.com/repos/${repo}/contents/${path.split("/").map(encodeURIComponent).join("/")}`;

export function makeAgentCommitHandler({ fetchImpl = fetch, getEnv = env, enabled = agentsEnabled, root = null, limiter = defaultLimiter } = {}) {
  return async (req) => {
    if (!enabled()) return agentsOff();
    if (req.method !== "POST") return json(405, { error: "Use POST." }, NO_STORE);
    const who = await requireSuperAdmin(req, { url: getEnv("SUPABASE_URL"), key: getEnv("SUPABASE_PUBLISHABLE_KEY"), fetchImpl });
    if (!who.ok) return json(who.status, { error: who.error }, NO_STORE);

    const rl = limiter.take(`commit:${who.user.id}`);
    if (!rl.ok) return json(429, { error: `Too many commits. Try again in ${rl.retryAfter} seconds.` }, { ...NO_STORE, "retry-after": String(rl.retryAfter) });

    const body = await readJson(req, MAX_BODY);
    if (!body.ok) return body.response;
    const { agent: name, summary, files } = body.data || {};
    const base = root || findRoot();
    const agent = base && typeof name === "string" ? loadAgents(base).find((a) => a.name === name) : null;
    if (!agent) return json(400, { error: "Unknown agent." }, NO_STORE);

    const check = validateChange({ summary, files }, agent.name);
    if (!check.ok) {
      audit("agent_commit_denied", { user: who.user.id, agent: agent.name, paths: check.files.map((f) => f.path), errors: check.errors });
      return json(400, { error: "This change is not allowed.", details: check.errors }, NO_STORE);
    }

    const repo = getEnv("GITHUB_REPO") || "";
    const token = getEnv("GITHUB_TOKEN");
    if (!REPO.test(repo) || !token) return json(503, { error: "GitHub is not set up on the server (GITHUB_REPO / GITHUB_TOKEN)." }, NO_STORE);
    const gh = { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "tidemark-recovery-agent-console" };
    const message = `agents(${agent.name}): ${summary.trim()}\n\nApproved-by: ${who.user.id}`;

    const commits = [];
    for (const f of files) {
      const url = contentsUrl(repo, f.path);
      try {
        let sha;
        const cur = await fetchImpl(`${url}?ref=${BRANCH}`, { headers: gh, signal: AbortSignal.timeout(15_000) });
        if (cur.status === 200) sha = (await cur.json())?.sha;
        else if (cur.status !== 404) throw new Error(`GET ${cur.status}`);
        const put = await fetchImpl(url, {
          method: "PUT",
          headers: { ...gh, "content-type": "application/json" },
          body: JSON.stringify({ message, content: Buffer.from(f.content, "utf8").toString("base64"), branch: BRANCH, ...(sha ? { sha } : {}) }),
          signal: AbortSignal.timeout(15_000),
        });
        if (!put.ok) throw new Error(`PUT ${put.status}`);
        const out = await put.json();
        commits.push({ path: f.path, sha: out?.commit?.sha || null, url: out?.commit?.html_url || null });
      } catch (e) {
        audit("agent_commit_error", { user: who.user.id, agent: agent.name, path: f.path, message: String(e?.message || e).slice(0, 100), done: commits.map((c) => c.sha) });
        return json(502, { error: `GitHub refused or failed on ${f.path}. Files before it were committed.`, commits }, NO_STORE);
      }
    }
    audit("agent_commit", { user: who.user.id, agent: agent.name, paths: commits.map((c) => c.path), shas: commits.map((c) => c.sha) });
    return json(200, { ok: true, commits, note: "Netlify redeploys from main in about a minute." }, NO_STORE);
  };
}

export default makeAgentCommitHandler();
export const config = { path: "/api/agent-commit" };
