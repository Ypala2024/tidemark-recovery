// Synthetic NWS FeatureCollection shaped like api.weather.gov/alerts/active (no live sample was
// reachable: docs/agent-interviews/02). Times are relative to `now` so tests never go stale.
export function nwsFixture(now = new Date()) {
  const iso = (h) => new Date(now.getTime() + h * 3600_000).toISOString();
  const f = (id, props) => ({ id, type: "Feature", properties: { id, ...props } });
  return {
    type: "FeatureCollection",
    features: [
      f("a-minor", { event: "Coastal Flood Statement", headline: "Minor coastal flooding", severity: "Minor", urgency: "Expected",
        areaDesc: "Coastal Volusia", effective: iso(-1), ends: iso(6), expires: iso(6), instruction: "Avoid low roads.", geocode: { SAME: ["012127"] } }),
      f("a-severe", { event: "Flood Warning", headline: "Flood Warning for the St. Johns River", severity: "Severe", urgency: "Immediate",
        areaDesc: "Volusia; Seminole", effective: iso(-3), ends: null, expires: iso(12), instruction: "x".repeat(600), geocode: { SAME: ["012127", "012117"] } }),
      f("a-expired", { event: "Wind Advisory", headline: "Expired", severity: "Moderate", urgency: "Past",
        areaDesc: "Volusia", effective: iso(-10), ends: iso(-1), expires: iso(-1), instruction: null, geocode: { SAME: ["012127"] } }),
      f("a-other", { event: "Heat Advisory", headline: "Somewhere else", severity: "Extreme", urgency: "Immediate",
        areaDesc: "Miami-Dade", effective: iso(-1), ends: iso(5), expires: iso(5), instruction: null, geocode: { SAME: ["012086"] } }),
    ],
  };
}
