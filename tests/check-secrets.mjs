// Release gate: leaked-key scan. This runs Ines's fixed command from docs/agent-interviews/04-security.md
// (git grep -nE "<pattern>" -- . ':!*.md'); the exact pattern is in the qa-release-gate skill.
// Exit 1 from git grep = nothing found = PASS. --untracked also scans new files not yet added.
// The pattern is assembled from pieces so this file never matches itself.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const PATTERN = ["sk-" + "ant-", "github" + "_pat_", "sb_" + "secret_", "ey" + "J[A-Za-z0-9_-]{20,}\\."].join("|");

export function scan(cwd = fileURLToPath(new URL("..", import.meta.url))) {
  const r = spawnSync("git", ["grep", "--untracked", "-nE", PATTERN, "--", ".", ":!*.md"], { cwd, encoding: "utf8" });
  return { clean: r.status === 1, status: r.status, output: (r.stdout || "") + (r.stderr || "") };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = scan();
  if (r.clean) console.log("PASS: no leaked keys found");
  else { console.error("FAIL: possible secrets found\n" + r.output); process.exit(1); }
}
