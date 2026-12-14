// Parse and validate the ```change block from the agent-console-protocol skill.
import { checkPath } from "./allow-list.mjs";

export const MAX_FILES = 5;
export const MAX_FILE_BYTES = 200 * 1024;
export const MAX_SUMMARY = 120;

const OPENER = /(^|\n)```change[ \t]*\r?\n/g;

/**
 * Find the change block in an agent reply. File contents may themselves contain ``` fences
 * (for example a markdown knowledge file), so we try each closing fence until the JSON parses.
 * @returns {{change:object|null, error:string|null, start?:number}}
 */
export function parseChangeBlock(text) {
  if (typeof text !== "string") return { change: null, error: null };
  const openers = [...text.matchAll(OPENER)];
  if (openers.length === 0) return { change: null, error: null };
  if (openers.length > 1) return { change: null, error: "The reply has more than one change block; exactly one is allowed." };
  const bodyStart = openers[0].index + openers[0][0].length;
  const closer = /\r?\n```[ \t]*(?=\r?\n|$)/g;
  closer.lastIndex = bodyStart;
  let m;
  while ((m = closer.exec(text))) {
    try {
      const data = JSON.parse(text.slice(bodyStart, m.index));
      return { change: data, error: null, start: openers[0].index };
    } catch {
      /* try the next fence */
    }
  }
  return { change: null, error: "The change block is not valid JSON." };
}

const utf8Bytes = (s) => Buffer.byteLength(s, "utf8");

/**
 * Validate a change ({summary, files}) for one agent. Used by agent-chat (to show it)
 * and by agent-commit (to enforce it).
 * @returns {{ok:boolean, errors:string[], files:{path:string, ok:boolean, reason?:string, bytes:number}[]}}
 */
export function validateChange(change, agent) {
  const errors = [];
  const fileResults = [];
  if (!change || typeof change !== "object" || Array.isArray(change)) return { ok: false, errors: ["change must be an object"], files: [] };
  const { summary, files } = change;
  if (typeof summary !== "string" || !summary.trim()) errors.push("summary is required");
  else if (summary.length > MAX_SUMMARY) errors.push(`summary must be at most ${MAX_SUMMARY} characters`);
  else if (/[\r\n\u0000-\u001f\u007f]/.test(summary)) errors.push("summary must be one line of plain text");
  if (!Array.isArray(files) || files.length === 0) errors.push("files must be a non-empty list");
  else if (files.length > MAX_FILES) errors.push(`at most ${MAX_FILES} files per change`);
  else {
    const seen = new Set();
    for (const f of files) {
      const path = f && typeof f === "object" ? f.path : undefined;
      const content = f && typeof f === "object" ? f.content : undefined;
      const res = { path: typeof path === "string" ? path : String(path), ok: true, bytes: 0 };
      const pc = checkPath(path, agent);
      if (!pc.ok) { res.ok = false; res.reason = pc.reason; }
      else if (seen.has(path.toLowerCase())) { res.ok = false; res.reason = "duplicate path"; }
      else if (typeof content !== "string") { res.ok = false; res.reason = "content must be a string"; }
      else if (typeof content.isWellFormed === "function" && !content.isWellFormed()) { res.ok = false; res.reason = "content is not valid UTF-8 text"; }
      else {
        res.bytes = utf8Bytes(content);
        if (res.bytes > MAX_FILE_BYTES) { res.ok = false; res.reason = "file is larger than 200 KB"; }
      }
      if (typeof path === "string") seen.add(path.toLowerCase());
      if (!res.ok) errors.push(`${res.path}: ${res.reason}`);
      fileResults.push(res);
    }
  }
  return { ok: errors.length === 0, errors, files: fileResults };
}
