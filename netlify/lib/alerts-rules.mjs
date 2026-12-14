// NWS active alerts for one Florida county. Skill: .claude/skills/nws-alerts-api. Decision D12.

export const NWS_ENDPOINT = "https://api.weather.gov/alerts/active?area=FL"; // no `limit` param: it returns 400
export const NWS_SOURCE = "National Weather Service";
const DEFAULT_CONTACT = "contact via GitHub Ypala2024";
const SEVERITY = { Extreme: 4, Severe: 3, Moderate: 2, Minor: 1, Unknown: 0 };

/** NWS requires a User-Agent with a contact. The contact comes from NWS_CONTACT (approved). */
export function nwsUserAgent(contact) {
  const clean = String(contact || "").replace(/[\r\n\t]/g, " ").replace(/[^\x20-\x7e]/g, "").trim().slice(0, 100);
  return `TidemarkRecovery/1.0 (class project; ${clean ? `contact: ${clean}` : DEFAULT_CONTACT})`;
}

/**
 * Filter to one county, drop expired alerts, sort Extreme > ... > Unknown then newest `effective`.
 * @param {object} geojson  NWS FeatureCollection
 * @param {string} fips     3-digit county FIPS
 * @param {Date} now
 */
export function filterAlerts(geojson, fips, now = new Date()) {
  const same = "012" + fips;
  const features = Array.isArray(geojson?.features) ? geojson.features : [];
  const out = [];
  for (const f of features) {
    const p = f?.properties;
    if (!p) continue;
    const codes = p.geocode?.SAME;
    if (!Array.isArray(codes) || !codes.includes(same)) continue;
    const ends = p.ends || p.expires || null;
    if (ends && Date.parse(ends) < now.getTime()) continue; // drop expired (D12)
    out.push({
      id: typeof p.id === "string" ? p.id : f.id || null,
      event: p.event || "Weather alert",
      headline: p.headline || null,
      severity: p.severity in SEVERITY ? p.severity : "Unknown",
      urgency: p.urgency || null,
      areaDesc: p.areaDesc || null,
      effective: p.effective || null,
      ends,
      instruction: typeof p.instruction === "string" ? p.instruction.slice(0, 400) : null,
    });
  }
  out.sort((a, b) => SEVERITY[b.severity] - SEVERITY[a.severity] || (Date.parse(b.effective) || 0) - (Date.parse(a.effective) || 0));
  return out;
}
