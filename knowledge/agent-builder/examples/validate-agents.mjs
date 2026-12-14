// Checks every agent file has the required frontmatter and a knowledge folder.
import { readdirSync, readFileSync, existsSync } from "node:fs";
const dir = new URL("../../../.claude/agents/", import.meta.url);
let ok = 0;
for (const f of readdirSync(dir)) {
  const t = readFileSync(new URL(f, dir), "utf8");
  const m = t.match(/^---\n([\s\S]*?)\n---/);
  const fm = Object.fromEntries((m?.[1] || "").split("\n").map(l => [l.split(":")[0], l.slice(l.indexOf(":") + 1).trim()]));
  const problems = ["name", "description", "model"].filter(k => !fm[k]);
  if (!existsSync(new URL(`../../../knowledge/${fm.name}/`, import.meta.url))) problems.push("no knowledge folder");
  if (problems.length) console.log("FAIL", f, problems.join(", ")); else ok++;
}
console.log(`${ok} agents valid`);
