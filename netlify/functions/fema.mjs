// GET /api/fema?fips=127 → is FEMA individual help open in this Florida county?
import { buildFemaUrl, summarizeFema, validFips, floridaToday, FEMA_SOURCE, FEMA_CITE, APPLY_URL } from "../lib/fema-rules.mjs";
import { json } from "../lib/http.mjs";

export function makeFemaHandler({ fetchImpl = fetch, now = () => new Date() } = {}) {
  return async (req) => {
    if (req.method !== "GET") return json(405, { error: "Use GET." });
    const fips = new URL(req.url).searchParams.get("fips") || "";
    if (!validFips(fips)) return json(400, { error: "fips must be a 3-digit Florida county code, like 111." });
    const at = now();
    let rows;
    try {
      const res = await fetchImpl(buildFemaUrl(fips, at), {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) throw new Error(`OpenFEMA ${res.status}`);
      const body = await res.json();
      rows = body?.DisasterDeclarationsSummaries;
      if (!Array.isArray(rows)) throw new Error("unexpected OpenFEMA response");
    } catch (e) {
      console.log(JSON.stringify({ event: "fema_error", fips, message: String(e?.message || e).slice(0, 200) }));
      // Never "not declared" when we simply couldn't ask (decision D13).
      return json(502, { error: "Couldn't reach FEMA", source: FEMA_SOURCE }, { "cache-control": "no-store" });
    }
    const today = floridaToday(at);
    const summary = summarizeFema(rows, fips, today);
    return json(200, {
      fips,
      today,
      fetchedAt: at.toISOString(),
      ...summary,
      applyUrl: APPLY_URL,
      source: FEMA_SOURCE,
      cite: FEMA_CITE,
    }, { "cache-control": "public, max-age=600" });
  };
}

export default makeFemaHandler();
export const config = { path: "/api/fema" };
