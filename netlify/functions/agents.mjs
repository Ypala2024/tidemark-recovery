// GET /api/agents → the 13 agents (name, model, personality, knowledge). super_admin only.
import { agentsEnabled, agentsOff, json, env, NO_STORE } from "../lib/http.mjs";
import { requireSuperAdmin } from "../lib/auth.mjs";
import { loadAgents, publicAgent, modelAlias } from "../lib/agents-registry.mjs";

export function makeAgentsHandler({ fetchImpl = fetch, getEnv = env, enabled = agentsEnabled, load = loadAgents } = {}) {
  return async (req) => {
    if (!enabled()) return agentsOff();
    if (req.method !== "GET") return json(405, { error: "Use GET." }, NO_STORE);
    const who = await requireSuperAdmin(req, { url: getEnv("SUPABASE_URL"), key: getEnv("SUPABASE_PUBLISHABLE_KEY"), fetchImpl });
    if (!who.ok) return json(who.status, { error: who.error }, NO_STORE);
    const override = getEnv("AGENT_MODEL");
    const agents = load().map((a) => publicAgent(a, override));
    return json(200, { agents, modelOverride: modelAlias(override) }, NO_STORE);
  };
}

export default makeAgentsHandler();
export const config = { path: "/api/agents" };
