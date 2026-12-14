// Lists which required env vars are missing (run in a function or locally).
// AGENTS_ENABLED is required and fails closed: agents run only when it is exactly "true" (decision D10).
const need = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "GITHUB_REPO", "ANTHROPIC_API_KEY", "GITHUB_TOKEN", "AGENTS_ENABLED", "NWS_CONTACT"];
const missing = need.filter(k => !process.env[k]);
console.log(missing.length ? "missing: " + missing.join(", ") : "all set");
console.log("agents:", process.env.AGENTS_ENABLED === "true" ? "ON" : "OFF (AGENTS_ENABLED is not exactly \"true\")");
