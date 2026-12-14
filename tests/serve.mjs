// Local static server for public/ with mocked /api/* (used by the e2e tests and `npm run serve`).
// The mocks run the real rule modules (fema-rules, alerts-rules) on fixture data.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { summarizeFema, FEMA_SOURCE, FEMA_CITE, APPLY_URL } from "../netlify/lib/fema-rules.mjs";
import { filterAlerts } from "../netlify/lib/alerts-rules.mjs";
import { ROWS_BY_FIPS } from "./fixtures/fema-rows.mjs";
import { nwsFixture } from "./fixtures/nws.mjs";

const ROOT = fileURLToPath(new URL("../public/", import.meta.url));
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json", ".svg": "image/svg+xml" };
// Mirrors netlify.toml: every page gets script-src 'self'; only the Agents page may load the pinned supabase-js file.
const CSP_BASE = "default-src 'self'; script-src SCRIPTS; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://*.supabase.co; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'";
const CSP = CSP_BASE.replace("SCRIPTS", "'self'");
const CSP_AGENTS = CSP_BASE.replace("SCRIPTS", "'self' https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js");
const cspFor = (pathname) => (/^\/agents(\.html)?$/.test(pathname) ? CSP_AGENTS : CSP);

export function startServer({ port = 0, today = "2026-12-14", femaDown = new Set(["099"]), config = null } = {}) {
  const hits = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    hits.push(url.pathname + url.search);
    const send = (status, body, headers = {}) => {
      res.writeHead(status, { "content-type": "application/json", "content-security-policy": CSP, ...headers });
      res.end(typeof body === "string" ? body : JSON.stringify(body));
    };
    if (url.pathname === "/api/fema") {
      const fips = url.searchParams.get("fips");
      if (femaDown.has(fips)) return send(502, { error: "Couldn't reach FEMA", source: FEMA_SOURCE });
      const rows = ROWS_BY_FIPS[fips] || [];
      return send(200, { fips, today, fetchedAt: new Date().toISOString(), ...summarizeFema(rows, fips, today), applyUrl: APPLY_URL, source: FEMA_SOURCE, cite: FEMA_CITE });
    }
    if (url.pathname === "/api/alerts") {
      const fips = url.searchParams.get("fips");
      return send(200, { fips, fetchedAt: new Date().toISOString(), alerts: filterAlerts(nwsFixture(), fips), source: "Source: National Weather Service" });
    }
    if (url.pathname === "/api/config") return config ? send(200, config, { "cache-control": "no-store" }) : send(503, { error: "Login isn't set up yet." }, { "cache-control": "no-store" });
    if (url.pathname.startsWith("/api/")) return send(401, { error: "Sign in first." }, { "cache-control": "no-store" });

    let p = decodeURIComponent(url.pathname);
    if (p.endsWith("/")) p += "index.html";
    const file = normalize(join(ROOT, p));
    if (!file.startsWith(ROOT)) return send(403, "forbidden");
    try {
      const s = await stat(file);
      if (!s.isFile()) throw new Error("not file");
      const body = await readFile(file);
      res.writeHead(200, { "content-type": TYPES[extname(file)] || "application/octet-stream", "content-security-policy": cspFor(url.pathname), "cache-control": "no-cache" });
      res.end(body);
    } catch {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("not found");
    }
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => resolve({ server, hits, url: `http://127.0.0.1:${server.address().port}` })));
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { url } = await startServer({ port: Number(process.env.PORT) || 8888 });
  console.log(`Tidemark Recovery (mocked APIs) at ${url}`);
}
