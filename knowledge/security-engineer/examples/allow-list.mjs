// The path allow-list agents must pass before any commit (decision D10).
// The live, tested version is netlify/lib/allow-list.mjs; this example mirrors its rules.
// The earlier example here was too loose (it allowed public/_Headers, public//_headers,
// public/%2e%2e/netlify.toml and more): see docs/agent-interviews/04-security.md R4.
const DENIED = new Set(["public/_headers", "public/_redirects", "public/sw.js", "public/js/auth.js", "public/agents.html", "public/js/agents.js", "public/css/app.css"]);
export function allowed(p, agent) {
  if (typeof p !== "string" || p.length === 0 || p.length > 200) return false;
  if (!/^[A-Za-z0-9._/-]+$/.test(p) || p.startsWith("/") || p.endsWith("/")) return false;
  const seg = p.split("/");
  if (seg.some((s) => s === "" || s.startsWith("."))) return false;
  const lower = p.toLowerCase();
  if (DENIED.has(lower) || lower.startsWith("public/_headers/") || lower.startsWith("public/_redirects/")) return false;
  if (seg.map((s) => s.toLowerCase()).includes("vendor") || /\.min\.(js|css)$/.test(lower)) return false;
  if (seg[0] === "public") return seg.length >= 2;
  if (seg[0] === "knowledge") return seg.length >= 3 && seg[1] === agent;
  return false;
}
for (const p of ["public/index.html", "knowledge/qa-engineer/docs/x.md", "knowledge/security-engineer/x.md", "netlify/functions/agent-chat.mjs",
  ".claude/agents/security-engineer.md", "public/../netlify.toml", "public/_Headers", "public/%2e%2e/netlify.toml", "public/SW.js"])
  console.log(allowed(p, "qa-engineer") ? "ALLOW" : "DENY ", p);
