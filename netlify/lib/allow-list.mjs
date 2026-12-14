// Which files an agent may change from the Agents page (decision D10, Ines's record).
// Checked on the server inside agent-commit (and shown in agent-chat), never trusted from the browser.

export const MAX_PATH = 200;

// Compared lowercase, so case tricks like public/_Headers or public/SW.js are denied.
export const DENIED_FILES = new Set([
  "public/_headers",
  "public/_redirects",
  "public/sw.js",
  "public/js/auth.js",
  "public/agents.html",
  "public/js/agents.js",
  "public/css/app.css", // D18: a CSS change could hide parts of a later diff on the Agents page
  "public/js/pwa.js", // D19: registers the service worker on every page
]);
// D19 (N7): anything that could pass for the Agents page (public/agents2.html, public/agents/x.html, ...).
const DENIED_PREFIXES = ["public/_headers/", "public/_redirects/", "public/agents"];
// D19: no new top-level scripts in public/ (a root-scoped script could be registered as a second service worker).
const TOP_LEVEL_SCRIPT = /^public\/[^/]+\.(m?js|cjs)$/i;

/** Vendored libraries: anything in a vendor/ folder, or any minified bundle. */
function isVendored(lower) {
  return lower.split("/").includes("vendor") || lower.endsWith(".min.js") || lower.endsWith(".min.css");
}

export const AGENT_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * @param {unknown} path  repo-relative path proposed by an agent
 * @param {string} agent  the proposing agent's name (e.g. "qa-engineer")
 * @returns {{ok:true} | {ok:false, reason:string}}
 */
export function checkPath(path, agent) {
  if (typeof path !== "string" || path.length === 0) return deny("path must be a non-empty string");
  if (path.length > MAX_PATH) return deny("path is too long");
  // Only plain ASCII letters, digits, dot, underscore, hyphen and slash. This alone rejects
  // URL-encoding (%), backslashes, NUL and other control characters, spaces and Unicode look-alikes.
  if (!/^[A-Za-z0-9._/-]+$/.test(path)) return deny("path has characters that are not allowed");
  if (path.startsWith("/")) return deny("path must be relative");
  if (path.endsWith("/")) return deny("path must name a file");
  const segments = path.split("/");
  if (segments.some((s) => s === "")) return deny("path has an empty segment (//)");
  if (segments.some((s) => s === "." || s === "..")) return deny("path has . or .. segments");
  if (segments.some((s) => s.startsWith("."))) return deny("hidden files and folders are not allowed");

  const lower = path.toLowerCase();
  if (DENIED_FILES.has(lower) || DENIED_PREFIXES.some((p) => lower.startsWith(p))) return deny("this file is protected (decision D10)");
  if (TOP_LEVEL_SCRIPT.test(path)) return deny("scripts directly inside public/ are protected (decision D19)");
  if (isVendored(lower)) return deny("vendored libraries are protected (decision D10)");

  const [top] = segments;
  if (top === "public") {
    if (segments.length < 2) return deny("path must name a file inside public/");
    return { ok: true };
  }
  if (top === "knowledge") {
    if (typeof agent !== "string" || !AGENT_NAME.test(agent)) return deny("unknown agent");
    if (segments.length < 3) return deny("path must name a file inside knowledge/<agent>/");
    if (segments[1] !== agent) return deny(`an agent may write only to its own folder knowledge/${agent}/`);
    return { ok: true };
  }
  return deny("only public/** and knowledge/<agent>/** may be changed");
}

export function isAllowedPath(path, agent) {
  return checkPath(path, agent).ok;
}

function deny(reason) {
  return { ok: false, reason };
}
