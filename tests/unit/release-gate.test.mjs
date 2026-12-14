// Static release-gate checks (qa-release-gate skill): secrets, manifest icons, headers, service worker, pages.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { scan } from "../check-secrets.mjs";

const root = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, root), "utf8");

test("no leaked keys (Ines's fixed git grep)", () => {
  const r = scan();
  assert.equal(r.clean, true, r.output);
});

test("manifest: required fields and every icon exists at its stated size", () => {
  const m = JSON.parse(read("public/manifest.webmanifest"));
  assert.equal(m.start_url, "/");
  assert.equal(m.display, "standalone");
  assert.ok(m.name && m.short_name && m.theme_color && m.background_color);
  const sizes = new Set();
  for (const i of m.icons) {
    const buf = readFileSync(new URL("public" + i.src, root));
    assert.equal(buf.subarray(1, 4).toString(), "PNG", i.src);
    const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
    assert.equal(`${w}x${h}`, i.sizes, i.src);
    sizes.add(i.sizes + (i.purpose === "maskable" ? "m" : ""));
  }
  for (const s of ["192x192", "512x512", "512x512m"]) assert.ok(sizes.has(s), s);
  const apple = readFileSync(new URL("public/icons/apple-touch-icon.png", root));
  assert.equal(apple.readUInt32BE(16), 180);
});

test("every page: manifest, apple-touch-icon, viewport, no inline script or style (strict CSP)", () => {
  const pages = readdirSync(new URL("public/", root)).filter((f) => f.endsWith(".html"));
  assert.ok(pages.length >= 7);
  for (const p of pages) {
    const html = read("public/" + p);
    assert.match(html, /<link rel="manifest" href="\/manifest.webmanifest">/, p);
    assert.match(html, /rel="apple-touch-icon"/, p);
    assert.match(html, /width=device-width/, p);
    assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, p);
    assert.doesNotMatch(html, /\sstyle="/, p);
    assert.doesNotMatch(html, /\son[a-z]+="/, p);
    for (const m of html.matchAll(/<script[^>]*src="(https?:[^"]+)"[^>]*>/g)) {
      assert.match(m[0], /integrity="sha384-/, `${p} external script needs SRI`);
      assert.ok(m[1].startsWith("https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2."), m[1]);
    }
  }
});

test("netlify.toml: publish, functions, included_files, per-page strict CSP (jsDelivr only on the Agents page), security headers", () => {
  const t = read("netlify.toml");
  assert.match(t, /publish = "public"/);
  assert.match(t, /directory = "netlify\/functions"/);
  assert.match(t, /included_files = \[[^\]]*"\.claude\/agents\/\*\*"[^\]]*"knowledge\/\*\*"/);
  // Map each [[headers]] path to its CSP strings.
  const byPath = new Map();
  for (const block of t.split("[[headers]]").slice(1)) {
    const path = block.match(/for = "([^"]+)"/)?.[1];
    const csps = [...block.matchAll(/Content-Security-Policy = "([^"]+)"/g)].map((m) => m[1]);
    if (path) byPath.set(path, [...(byPath.get(path) || []), ...csps]);
  }
  assert.equal((byPath.get("/*") || []).length, 0, "no site-wide CSP: browsers would enforce it on top of the Agents page CSP");
  const SUPA_JS = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js";
  const pages = readdirSync(new URL("public/", root)).filter((f) => f.endsWith(".html"));
  for (const f of pages) {
    const paths = f === "index.html" ? ["/", "/index.html"] : [`/${f}`, `/${f.replace(/\.html$/, "")}`];
    for (const p of paths) {
      const list = byPath.get(p) || [];
      assert.equal(list.length, 1, `${p} must have exactly one CSP`);
      const csp = list[0];
      assert.match(csp, /default-src 'self'/, p);
      assert.match(csp, /connect-src 'self' https:\/\/[a-z0-9]+\.supabase\.co[; ]/, p);
      assert.match(csp, /frame-ancestors 'none'/, p);
      assert.match(csp, /object-src 'none'/, p);
      assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|\*;|data: https:/, p);
      const scriptSrc = csp.match(/script-src ([^;]+)/)[1].trim();
      if (f === "agents.html") assert.equal(scriptSrc, `'self' ${SUPA_JS}`, p);
      else assert.equal(scriptSrc, "'self'", p);
    }
  }
  for (const h of ['X-Frame-Options = "DENY"', 'X-Content-Type-Options = "nosniff"', 'Referrer-Policy = "strict-origin-when-cross-origin"']) assert.ok(t.includes(h), h);
  assert.equal(existsSync(new URL("public/_headers", root)), false, "headers live in netlify.toml, not public/_headers");
});

test("service worker: versioned cache, offline fallback, never caches agent/config/auth", () => {
  const sw = read("public/sw.js");
  assert.match(sw, /const CACHE = "tidemark-v\d/);
  assert.match(sw, /"\/offline.html"/);
  assert.match(sw, /const DATA_PATHS = \["\/api\/fema", "\/api\/alerts"\]/);
  assert.match(sw, /url\.origin !== self\.location\.origin\) return;/);
  const shell = sw.match(/const SHELL = \[([\s\S]*?)\];/)[1];
  assert.doesNotMatch(shell, /agent|auth|config|supabase/i);
  for (const f of shell.match(/"([^"]+)"/g).map((s) => s.slice(1, -1))) {
    const p = f === "/" ? "public/index.html" : "public" + f;
    assert.ok(existsSync(new URL(p, root)), `precached file missing: ${f}`);
  }
});

test("damage log code never sends data anywhere", () => {
  for (const f of ["public/js/damage-store.js", "public/js/log.js"]) {
    assert.doesNotMatch(read(f), /fetch\(|XMLHttpRequest|sendBeacon|WebSocket/, f);
  }
});

test("functions export v2 config paths", () => {
  for (const [f, p] of [["fema", "/api/fema"], ["alerts", "/api/alerts"], ["config", "/api/config"], ["agents", "/api/agents"], ["agent-chat", "/api/agent-chat"], ["agent-commit", "/api/agent-commit"]]) {
    assert.ok(read(`netlify/functions/${f}.mjs`).includes(`export const config = { path: "${p}" }`), f);
  }
});

test("SQL: RLS read-own-row, default role user, no client insert/update, role-guard trigger", () => {
  const sql = read("supabase/migrations/001_profiles.sql");
  assert.match(sql, /role\s+text not null default 'user' check \(role in \('user', 'super_admin'\)\)/);
  assert.match(sql, /enable row level security/);
  assert.match(sql, /for select\s+to authenticated\s+using \(\(select auth\.uid\(\)\) = id\)/);
  assert.match(sql, /revoke insert, update, delete on public\.profiles from anon, authenticated/);
  assert.match(sql, /before update on public\.profiles/);
  assert.doesNotMatch(sql, /for (insert|update|all)/i);
  const promote = read("supabase/manual/promote-super-admin.sql");
  assert.match(promote, /set role = 'super_admin'\s+where id = '/);
});
