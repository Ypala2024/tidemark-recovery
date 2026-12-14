import test from "node:test";
import assert from "node:assert/strict";
import { filterAlerts, nwsUserAgent, NWS_ENDPOINT } from "../../netlify/lib/alerts-rules.mjs";
import { makeAlertsHandler } from "../../netlify/functions/alerts.mjs";
import { nwsFixture } from "../fixtures/nws.mjs";

const NOW = new Date("2026-12-14T15:00:00Z");

test("filters to the county SAME code, drops expired, sorts by severity", () => {
  const out = filterAlerts(nwsFixture(NOW), "127", NOW);
  assert.deepEqual(out.map((a) => a.event), ["Flood Warning", "Coastal Flood Statement"]);
  assert.equal(out[0].ends, nwsFixture(NOW).features[1].properties.expires); // ends is null, falls back to expires
  assert.equal(out[0].instruction.length, 400);
});

test("another county sees only its own alerts", () => {
  assert.deepEqual(filterAlerts(nwsFixture(NOW), "086", NOW).map((a) => a.event), ["Heat Advisory"]);
  assert.deepEqual(filterAlerts(nwsFixture(NOW), "117", NOW).map((a) => a.event), ["Flood Warning"]);
  assert.deepEqual(filterAlerts(nwsFixture(NOW), "005", NOW), []);
  assert.deepEqual(filterAlerts(null, "005", NOW), []);
});

test("User-Agent uses NWS_CONTACT, strips control characters, falls back to the skill's contact", () => {
  assert.equal(nwsUserAgent("ops@example.org"), "TidemarkRecovery/1.0 (class project; contact: ops@example.org)");
  assert.equal(nwsUserAgent("a\r\nX-Evil: 1"), "TidemarkRecovery/1.0 (class project; contact: a  X-Evil: 1)");
  assert.equal(nwsUserAgent(""), "TidemarkRecovery/1.0 (class project; contact via GitHub Ypala2024)");
  assert.ok(!NWS_ENDPOINT.includes("limit"));
});

test("/api/alerts sends the User-Agent from NWS_CONTACT and returns filtered alerts", async () => {
  let seen;
  const h = makeAlertsHandler({
    fetchImpl: async (url, init) => { seen = { url, ua: init.headers["user-agent"], accept: init.headers.accept }; return Response.json(nwsFixture(NOW)); },
    now: () => NOW,
    getEnv: (k) => (k === "NWS_CONTACT" ? "team@example.org" : undefined),
  });
  const res = await h(new Request("https://x/api/alerts?fips=127"));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "public, max-age=120");
  assert.equal(seen.url, "https://api.weather.gov/alerts/active?area=FL");
  assert.equal(seen.ua, "TidemarkRecovery/1.0 (class project; contact: team@example.org)");
  assert.equal(seen.accept, "application/geo+json");
  assert.equal((await res.json()).alerts.length, 2);
});

test("/api/alerts: upstream error -> 502 naming the source; bad fips -> 400", async () => {
  const h = makeAlertsHandler({ fetchImpl: async () => new Response("", { status: 503 }), getEnv: () => undefined });
  const res = await h(new Request("https://x/api/alerts?fips=127"));
  assert.equal(res.status, 502);
  assert.equal((await res.json()).source, "National Weather Service");
  assert.equal((await h(new Request("https://x/api/alerts?fips=abc"))).status, 400);
});
