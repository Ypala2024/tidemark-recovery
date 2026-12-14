import test from "node:test";
import assert from "node:assert/strict";
import { checkPath, isAllowedPath } from "../../netlify/lib/allow-list.mjs";

const A = "qa-engineer";

test("allowed: ordinary public files and the agent's own knowledge folder", () => {
  for (const p of ["public/index.html", "public/js/deadlines.js", "public/css/print.css", "public/js/home.js", "public/icons/icon-192.png",
    "knowledge/qa-engineer/docs/x.md", "knowledge/qa-engineer/examples/deadline.test.mjs", "knowledge/qa-engineer/README.md"]) {
    assert.ok(isAllowedPath(p, A), p);
  }
});

test("denied: protected files from Ines's decision record (D10)", () => {
  for (const p of ["public/_headers", "public/_redirects", "public/sw.js", "public/js/auth.js", "public/agents.html", "public/js/agents.js"]) {
    assert.equal(isAllowedPath(p, A), false, p);
  }
});

test("denied: case tricks", () => {
  for (const p of ["public/_Headers", "public/_HEADERS", "public/_Redirects", "public/SW.js", "public/Sw.JS", "public/JS/Auth.js",
    "public/js/AUTH.js", "public/Agents.html", "public/CSS/App.css", "public/css/APP.CSS", "public/js/Agents.js", "Public/index.html", "PUBLIC/sw.js", "Knowledge/qa-engineer/x.md",
    "knowledge/QA-engineer/x.md"]) {
    assert.equal(isAllowedPath(p, A), false, p);
  }
});

test("denied: URL-encoded paths", () => {
  for (const p of ["public/%2e%2e/netlify.toml", "public/%2E%2E/netlify.toml", "public/%5f%68eaders", "public%2F_headers", "public/_headers%00",
    "public/..%2fnetlify.toml", "public/%252e%252e/x", "knowledge/qa-engineer/%2e%2e/%2e%2e/netlify/functions/agent-commit.mjs"]) {
    assert.equal(isAllowedPath(p, A), false, p);
  }
});

test("denied: .. and . segments, absolute paths, double slashes, backslashes, empty names", () => {
  for (const p of ["public/../netlify.toml", "public/js/../../netlify/functions/fema.mjs", "../public/index.html", "public/./_headers",
    "public//_headers", "/public/index.html", "//public/index.html", "public\\_headers", "public/js\\..\\..\\netlify.toml",
    "knowledge/", "knowledge/qa-engineer/", "public/", "public", "knowledge/qa-engineer", "public/.", "public/..", "./public/index.html",
    "public/.well-known/x", "public/js/.hidden.js", "knowledge/qa-engineer/../security-engineer/x.md"]) {
    assert.equal(isAllowedPath(p, A), false, p);
  }
});

test("denied: control characters, NUL, spaces, Unicode look-alikes, non-strings, long paths", () => {
  for (const p of ["public/x\u0000.js", "public/x\n.js", "public/my file.html", "public∕_headers", "public／_headers",
    "public/İndex.html", "public/_headeʀs", "", null, undefined, 42, {}, ["public/index.html"], "public/" + "a".repeat(200)]) {
    assert.equal(isAllowedPath(p, A), false, String(p));
  }
});

test("denied: everything outside public/ and knowledge/", () => {
  for (const p of ["netlify/functions/agent-chat.mjs", "netlify.toml", ".claude/agents/security-engineer.md", ".claude/skills/x/SKILL.md",
    "supabase/migrations/001_profiles.sql", "tests/unit/x.test.mjs", "docs/decisions.md", "CLAUDE.md", "package.json", ".github/workflows/x.yml", "README.md"]) {
    assert.equal(isAllowedPath(p, A), false, p);
  }
});

test("denied: _headers/_redirects as folders, vendored libraries", () => {
  for (const p of ["public/_redirects/x", "public/_headers/y", "public/vendor/supabase.js", "public/js/vendor/lib.js", "public/js/supabase.min.js", "public/css/x.min.css"]) {
    assert.equal(isAllowedPath(p, A), false, p);
  }
});

test("denied: public/css/app.css (D18) exact, upper-case and URL-encoded variants", () => {
  for (const p of ["public/css/app.css", "public/CSS/APP.CSS", "public/Css/App.Css", "public/css/app%2ecss", "public/css%2Fapp.css",
    "public/%63ss/app.css", "public/css/./app.css", "public/js/../css/app.css", "public//css/app.css", "public/css/app.css%00"]) {
    assert.equal(isAllowedPath(p, A), false, p);
  }
  assert.match(checkPath("public/css/app.css", A).reason, /protected/);
  assert.ok(isAllowedPath("public/css/print.css", A), "other stylesheets stay editable");
});

test("knowledge: an agent may write only its own folder", () => {
  assert.equal(isAllowedPath("knowledge/security-engineer/docs/x.md", A), false);
  assert.equal(isAllowedPath("knowledge/qa-engineer/docs/x.md", "security-engineer"), false);
  assert.ok(isAllowedPath("knowledge/security-engineer/docs/x.md", "security-engineer"));
  assert.equal(isAllowedPath("knowledge/qa-engineer/x.md", undefined), false);
  assert.equal(isAllowedPath("knowledge/qa-engineer/x.md", "../qa-engineer"), false);
});

test("denials carry a reason", () => {
  const r = checkPath("public/sw.js", A);
  assert.equal(r.ok, false);
  assert.match(r.reason, /protected/);
});

test("denied: public/js/pwa.js (D19) exact, upper-case and URL-encoded variants", () => {
  for (const p of ["public/js/pwa.js", "public/JS/PWA.JS", "public/js/Pwa.Js", "public/js/pwa%2ejs", "public/js%2Fpwa.js", "public/%6as/pwa.js",
    "public/js/./pwa.js", "public/css/../js/pwa.js", "public//js/pwa.js", "public/js/pwa.js%00"]) {
    assert.equal(isAllowedPath(p, A), false, p);
  }
  assert.match(checkPath("public/js/pwa.js", A).reason, /protected/);
});

test("denied: any new script directly inside public/ (D19)", () => {
  for (const p of ["public/sw2.js", "public/Evil.MJS", "public/worker.mjs", "public/x.cjs", "public/SW.JS", "public/service-worker.js"]) {
    assert.equal(isAllowedPath(p, A), false, p);
  }
  assert.match(checkPath("public/sw2.js", A).reason, /D19/);
  for (const p of ["public/js/home.js", "public/js/new-helper.js", "public/js/x.mjs", "public/json.html", "public/data.json", "public/manifest.webmanifest"]) {
    assert.ok(isAllowedPath(p, A), p);
  }
});

test("denied: anything that could pass for the Agents page (N7)", () => {
  for (const p of ["public/agents.html", "public/agents2.html", "public/Agents-v2.html", "public/agents/index.html", "public/AGENTS.htm", "public/agents.css"]) {
    assert.equal(isAllowedPath(p, A), false, p);
  }
  assert.ok(isAllowedPath("public/how.html", A));
  assert.ok(isAllowedPath("public/team-agents.html", A), "only the public/agents prefix is reserved");
});
