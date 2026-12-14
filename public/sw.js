// Tidemark Recovery service worker (pwa-essentials skill). Agents may NOT edit this file (decision D10).
// Bump CACHE on every release.
const CACHE = "tidemark-v1-2026-12-14";
const DATA_CACHE = "tidemark-data-v1";
const SHELL = [
  "/", "/index.html", "/claim.html", "/log.html", "/how.html", "/resources.html", "/offline.html",
  "/css/app.css",
  "/js/home.js", "/js/claim.js", "/js/log.js", "/js/pwa.js", "/js/ui.js", "/js/counties.js",
  "/js/deadlines.js", "/js/ics.js", "/js/claim-store.js", "/js/damage-store.js",
  "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/icon-maskable-512.png", "/icons/apple-touch-icon.png",
];
// Live data that may be shown from cache when offline (always marked as saved/offline in the UI).
const DATA_PATHS = ["/api/fema", "/api/alerts"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== DATA_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Never touch other origins (Supabase, the CDN, FEMA links): the browser handles them directly.
  if (url.origin !== self.location.origin) return;
  // Never cache the Agents page, its scripts, auth or config.
  if (url.pathname.startsWith("/api/")) {
    if (DATA_PATHS.includes(url.pathname)) event.respondWith(networkFirstData(req));
    return; // /api/agent*, /api/agents, /api/config and anything else: straight to the network
  }
  if (["/agents", "/agents.html", "/js/agents.js", "/js/auth.js"].includes(url.pathname)) return;
  if (url.searchParams.has("__fresh")) return;

  if (req.mode === "navigate") {
    event.respondWith(networkFirstPage(req));
    return;
  }
  event.respondWith(staleWhileRevalidate(req));
});

async function networkFirstPage(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok && res.type === "basic") cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req, { ignoreSearch: true })) || (await cache.match("/offline.html"));
  }
}

async function networkFirstData(req) {
  const cache = await caches.open(DATA_CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req);
    if (!hit) return new Response(JSON.stringify({ error: "offline" }), { status: 503, headers: { "content-type": "application/json" } });
    const headers = new Headers(hit.headers);
    headers.set("x-tidemark-from-cache", "1");
    return new Response(await hit.blob(), { status: hit.status, headers });
  }
}

async function staleWhileRevalidate(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  const update = fetch(req)
    .then((res) => { if (res.ok && res.type === "basic") cache.put(req, res.clone()); return res; })
    .catch(() => null);
  return hit || (await update) || new Response("", { status: 504 });
}
