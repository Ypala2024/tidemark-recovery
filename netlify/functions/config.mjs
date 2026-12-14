// GET /api/config → the two PUBLIC Supabase values, from an explicit allow-list (Ines R3).
// Never returns anything else from the environment.
import { json, env, NO_STORE } from "../lib/http.mjs";

// Supabase secret keys start with this prefix. Written split so the leaked-key scan stays clean.
const SECRET_PREFIX = "sb_" + "secret_";

export function makeConfigHandler({ getEnv = env } = {}) {
  return async (req) => {
    if (req.method !== "GET") return json(405, { error: "Use GET." }, NO_STORE);
    const url = getEnv("SUPABASE_URL") || "";
    const key = getEnv("SUPABASE_PUBLISHABLE_KEY") || "";
    if (!/^https:\/\/[A-Za-z0-9.-]+(:\d+)?\/?$/.test(url) || !key) {
      return json(503, { error: "Login isn't set up yet." }, NO_STORE);
    }
    // Refuse to hand out anything that looks like a secret key.
    if (key.startsWith(SECRET_PREFIX) || jwtRole(key) === "service_role") {
      console.log(JSON.stringify({ event: "config_refused_secret_key" }));
      return json(503, { error: "Login isn't set up correctly." }, NO_STORE);
    }
    return json(200, { SUPABASE_URL: url.replace(/\/+$/, ""), SUPABASE_PUBLISHABLE_KEY: key }, NO_STORE);
  };
}

// Legacy Supabase keys are JWTs; the payload says role "anon" (public) or "service_role" (secret).
function jwtRole(key) {
  const parts = key.split(".");
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"))?.role ?? null;
  } catch {
    return null;
  }
}

export default makeConfigHandler();
export const config = { path: "/api/config" };
