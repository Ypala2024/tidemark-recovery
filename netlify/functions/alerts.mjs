// GET /api/alerts?fips=111 → active NWS alerts for one Florida county.
import { NWS_ENDPOINT, NWS_SOURCE, filterAlerts, nwsUserAgent } from "../lib/alerts-rules.mjs";
import { validFips } from "../lib/fema-rules.mjs";
import { json, env } from "../lib/http.mjs";

export function makeAlertsHandler({ fetchImpl = fetch, now = () => new Date(), getEnv = env } = {}) {
  return async (req) => {
    if (req.method !== "GET") return json(405, { error: "Use GET." });
    const fips = new URL(req.url).searchParams.get("fips") || "";
    if (!validFips(fips)) return json(400, { error: "fips must be a 3-digit Florida county code, like 111." });
    let body;
    try {
      const res = await fetchImpl(NWS_ENDPOINT, {
        headers: { "user-agent": nwsUserAgent(getEnv("NWS_CONTACT")), accept: "application/geo+json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`NWS ${res.status}`);
      body = await res.json();
    } catch (e) {
      console.log(JSON.stringify({ event: "nws_error", fips, message: String(e?.message || e).slice(0, 200) }));
      return json(502, { error: "Couldn't reach the National Weather Service", source: NWS_SOURCE }, { "cache-control": "no-store" });
    }
    const at = now();
    return json(200, {
      fips,
      fetchedAt: at.toISOString(),
      alerts: filterAlerts(body, fips, at),
      source: `Source: ${NWS_SOURCE}`,
    }, { "cache-control": "public, max-age=120" });
  };
}

export default makeAlertsHandler();
export const config = { path: "/api/alerts" };
