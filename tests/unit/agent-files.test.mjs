// The Agents page can only propose safe edits if the agent sees the real current file (Wren's finding, 14 Dec 2026).
import test from "node:test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { listSiteFiles, pickOpenFiles, buildSystemPrompt } from "../../netlify/functions/agent-chat.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));

test("lists the app's public files", () => {
  const files = listSiteFiles(root);
  assert.ok(files.some((f) => f.path === "public/index.html"));
  assert.ok(files.every((f) => f.path.startsWith("public/")));
});

test("opens the home page when the owner says 'home page' or names the path", () => {
  const site = listSiteFiles(root);
  assert.deepEqual(pickOpenFiles(root, "Add a line on the home page", site).map((f) => f.path), ["public/index.html"]);
  assert.deepEqual(pickOpenFiles(root, "edit public/claim.html please", site).map((f) => f.path), ["public/claim.html"]);
});

test("never opens unknown or traversal paths, and caps the count", () => {
  const site = listSiteFiles(root);
  assert.equal(pickOpenFiles(root, "public/../netlify.toml public/nope.html", site).length, 0);
  assert.ok(pickOpenFiles(root, "home page, claim clock, damage log, how it works, resources", site).length <= 3);
});

test("the system prompt quotes the current file and the file map", () => {
  const site = listSiteFiles(root);
  const open = pickOpenFiles(root, "home page", site);
  const s = buildSystemPrompt({ displayName: "Wren", name: "ux-designer-apple-hig", body: "x" }, [], [], site, open);
  assert.match(s, /<current-file path="public\/index.html">/);
  assert.match(s, /- public\/index.html \(\d+ bytes\)/);
});
