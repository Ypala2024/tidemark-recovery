// Lists which required env vars are missing (run in a function or locally).
const need = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "GITHUB_REPO", "ANTHROPIC_API_KEY", "GITHUB_TOKEN"];
const missing = need.filter(k => !process.env[k]);
console.log(missing.length ? "missing: " + missing.join(", ") : "all set");
