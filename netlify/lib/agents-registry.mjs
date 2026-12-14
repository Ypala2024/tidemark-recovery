// Reads the bundled .claude/agents/*.md files and knowledge/<agent>/ folders
// (netlify.toml included_files). The model is chosen here, on the server (decision D10/D16).
import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { AGENT_NAME } from "./allow-list.mjs";

// Product config: Claude Code aliases -> Claude API model IDs (docs/06-agent-console.md).
export const MODEL_IDS = {
  opus: "claude-opus-5-5",
  sonnet: "claude-sonnet-5-5",
  haiku: "claude-haiku-4-5-20251001",
};
export const DEFAULT_MODEL = "sonnet";
export const MAX_KNOWLEDGE_BYTES = 80 * 1024;

/** Find the repo root that holds .claude/agents (cwd locally; bundle root on Netlify). */
export function findRoot(candidates) {
  const here = dirname(fileURLToPath(import.meta.url));
  const list = candidates || [process.env.LAMBDA_TASK_ROOT, process.cwd(), join(here, ".."), join(here, "..", ".."), join(here, "..", "..", ".."), join(here, "..", "..", "..", "..")];
  for (const c of list) {
    if (c && existsSync(join(c, ".claude", "agents"))) return c;
  }
  return null;
}

/** Minimal YAML frontmatter reader for our agent files (key: value, and [a, b] lists). */
export function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: text };
  const data = {};
  for (const line of m[1].split(/\r?\n/)) {
    const i = line.indexOf(":");
    if (i < 1) continue;
    const k = line.slice(0, i).trim();
    let v = line.slice(i + 1).trim();
    if (v.startsWith("[") && v.endsWith("]")) v = v.slice(1, -1).split(",").map((s) => s.trim()).filter(Boolean);
    data[k] = v;
  }
  return { data, body: text.slice(m[0].length) };
}

/** Resolve the model alias for one agent: AGENT_MODEL overrides; else the agent's own; else sonnet. */
export function modelAlias(v) {
  if (typeof v !== "string") return null;
  const s = v.trim().toLowerCase();
  if (MODEL_IDS[s]) return s;
  return Object.keys(MODEL_IDS).find((k) => MODEL_IDS[k] === s) || null;
}

export function resolveModel(agentModel, override) {
  const alias = modelAlias(override) || modelAlias(agentModel) || DEFAULT_MODEL;
  return { alias, id: MODEL_IDS[alias] };
}

function listFiles(dir, base = dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const p = join(dir, e.name);
    if (e.isDirectory()) listFiles(p, base, out);
    else if (e.isFile()) out.push(p.slice(base.length + 1).split("\\").join("/"));
  }
  return out;
}

export function loadAgents(root = findRoot()) {
  if (!root) return [];
  const dir = join(root, ".claude", "agents");
  const agents = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".md")).sort()) {
    const text = readFileSync(join(dir, f), "utf8");
    const { data, body } = parseFrontmatter(text);
    const name = String(data.name || f.replace(/\.md$/, ""));
    if (!AGENT_NAME.test(name)) continue;
    const heading = body.match(/^#\s+([^:\n]+):\s*(.+)$/m);
    const personality = body.match(/\*\*Personality:\*\*\s*(.+)/);
    const knowledgeDir = join(root, "knowledge", name);
    agents.push({
      name,
      displayName: heading ? heading[1].trim() : name,
      role: heading ? heading[2].trim() : name,
      description: String(data.description || ""),
      model: typeof data.model === "string" ? data.model : DEFAULT_MODEL,
      skills: Array.isArray(data.skills) ? data.skills : [],
      personality: personality ? personality[1].trim() : "",
      knowledge: existsSync(knowledgeDir) ? listFiles(knowledgeDir).map((p) => `knowledge/${name}/${p}`) : [],
      body,
    });
  }
  return agents;
}

/** The agent's skills, as text, for the system prompt. */
export function loadSkills(root, skills) {
  const out = [];
  for (const s of skills) {
    if (!AGENT_NAME.test(s)) continue;
    const p = join(root, ".claude", "skills", s, "SKILL.md");
    if (existsSync(p)) out.push({ name: s, text: parseFrontmatter(readFileSync(p, "utf8")).body.trim() });
  }
  return out;
}

/** Knowledge files as text, capped in size. */
export function loadKnowledge(root, agent) {
  const out = [];
  let total = 0;
  for (const rel of agent.knowledge) {
    const p = join(root, rel);
    try {
      if (statSync(p).size > MAX_KNOWLEDGE_BYTES) continue;
      const text = readFileSync(p, "utf8");
      if (total + text.length > MAX_KNOWLEDGE_BYTES) break;
      total += text.length;
      out.push({ path: rel, text });
    } catch {
      /* skip unreadable */
    }
  }
  return out;
}

export function publicAgent(a, override) {
  const m = resolveModel(a.model, override);
  return {
    name: a.name,
    displayName: a.displayName,
    role: a.role,
    description: a.description,
    model: a.model,
    effectiveModel: m.alias,
    personality: a.personality,
    knowledge: a.knowledge,
    skills: a.skills,
  };
}
