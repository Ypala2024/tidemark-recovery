// The path allow-list agents must pass before any commit.
export function allowed(p) {
  if (typeof p !== "string" || p.includes("..") || p.startsWith("/") || p.includes("\\")) return false;
  if (p === "public/_headers" || p === "public/_redirects") return false;
  return p.startsWith("public/") || p.startsWith("knowledge/");
}
for (const p of ["public/index.html", "knowledge/qa-engineer/docs/x.md", "netlify/functions/agent-chat.mjs", ".claude/agents/security-engineer.md", "public/../netlify.toml", "public/_headers"])
  console.log(allowed(p) ? "ALLOW" : "DENY ", p);
