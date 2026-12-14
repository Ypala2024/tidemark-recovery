import test from "node:test";
import assert from "node:assert/strict";
import { parseChangeBlock, validateChange, MAX_FILE_BYTES } from "../../netlify/lib/change-block.mjs";

const block = (obj) => "Here is my proposal.\n```change\n" + JSON.stringify(obj) + "\n```\n";

test("parses the skill's example block", () => {
  const r = parseChangeBlock(block({ summary: "Bigger title", files: [{ path: "public/index.html", content: "<h1>Hi</h1>" }] }));
  assert.equal(r.error, null);
  assert.equal(r.change.summary, "Bigger title");
});

test("no block -> nothing; two blocks -> error; bad JSON -> error", () => {
  assert.deepEqual(parseChangeBlock("just chatting"), { change: null, error: null });
  const one = block({ summary: "a", files: [{ path: "public/a.html", content: "a" }] });
  assert.match(parseChangeBlock(one + one).error, /more than one/);
  assert.match(parseChangeBlock("```change\n{not json}\n```").error, /not valid JSON/);
  assert.deepEqual(parseChangeBlock(null), { change: null, error: null });
});

test("file content containing ``` fences (a markdown knowledge file) still parses", () => {
  const md = "# Notes\n\n```js\nconsole.log(1)\n```\n";
  const r = parseChangeBlock(block({ summary: "notes", files: [{ path: "knowledge/qa-engineer/docs/n.md", content: md }] }));
  assert.equal(r.error, null);
  assert.equal(r.change.files[0].content, md);
  // Pretty-printed JSON across several lines also works.
  const pretty = "```change\n" + JSON.stringify({ summary: "p", files: [{ path: "public/a.html", content: "```\nx" }] }, null, 2) + "\n```";
  assert.equal(parseChangeBlock(pretty).change.summary, "p");
});

test("validate: ok change", () => {
  const v = validateChange({ summary: "Fix typo", files: [{ path: "public/index.html", content: "x" }, { path: "knowledge/qa-engineer/a.md", content: "y" }] }, "qa-engineer");
  assert.equal(v.ok, true);
  assert.deepEqual(v.files.map((f) => f.ok), [true, true]);
});

test("validate: caps (5 files, 200 KB, summary 120 chars, one line, duplicates, content type)", () => {
  const f = (i) => ({ path: `public/f${i}.html`, content: "x" });
  assert.match(validateChange({ summary: "s", files: [0, 1, 2, 3, 4, 5].map(f) }, "a").errors[0], /at most 5/);
  assert.match(validateChange({ summary: "s", files: [] }, "a").errors[0], /non-empty/);
  assert.match(validateChange({ summary: "s", files: [{ path: "public/js/big.js", content: "a".repeat(MAX_FILE_BYTES + 1) }] }, "a").errors[0], /200 KB/);
  assert.ok(validateChange({ summary: "s", files: [{ path: "public/js/ok.js", content: "a".repeat(MAX_FILE_BYTES) }] }, "a").ok);
  assert.match(validateChange({ summary: "é".repeat(1), files: [{ path: "public/js/u.js", content: "é".repeat(MAX_FILE_BYTES / 2 + 1) }] }, "a").errors[0], /200 KB/); // bytes, not chars
  assert.match(validateChange({ summary: "x".repeat(121), files: [f(1)] }, "a").errors[0], /120/);
  assert.match(validateChange({ summary: "line1\nline2", files: [f(1)] }, "a").errors[0], /one line/);
  assert.match(validateChange({ summary: "", files: [f(1)] }, "a").errors[0], /summary/);
  assert.match(validateChange({ summary: "s", files: [f(1), { path: "public/F1.html", content: "x" }] }, "a").errors[0], /duplicate/);
  assert.match(validateChange({ summary: "s", files: [{ path: "public/js/a.js", content: 5 }] }, "a").errors[0], /string/);
  assert.match(validateChange({ summary: "s", files: [{ path: "public/js/a.js", content: "\ud800" }] }, "a").errors[0], /UTF-8/);
  assert.equal(validateChange(null, "a").ok, false);
  assert.equal(validateChange([], "a").ok, false);
});

test("validate: denied paths are reported per file", () => {
  const v = validateChange({ summary: "s", files: [{ path: "public/sw.js", content: "x" }, { path: "public/ok.html", content: "x" }] }, "qa-engineer");
  assert.equal(v.ok, false);
  assert.deepEqual(v.files.map((f) => f.ok), [false, true]);
});
