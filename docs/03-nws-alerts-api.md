# 3. National Weather Service alerts

- **Endpoint:** `https://api.weather.gov/alerts/active?area=FL`
- **Key:** none, but NWS **requires a `User-Agent` header** that identifies the app and a contact; requests without one can be blocked.
- **Format:** GeoJSON; each `feature.properties` has `event`, `headline`, `severity`, `urgency`, `areaDesc`, `effective`, `ends`/`expires`, `instruction`, and `geocode.SAME` (6-digit codes `0` + state FIPS + county FIPS, e.g. `012111` = St. Lucie).
- There is **no `limit` parameter** on `/alerts/active` (we learned this building Tidemark v2; it returns 400).
- **County filter:** keep features whose `geocode.SAME` contains `012` + county FIPS.
- Sort by severity: Extreme > Severe > Moderate > Minor > Unknown.

Sources: https://www.weather.gov/documentation/services-web-api · https://www.weather.gov/documentation/services-web-alerts (retrieved 13 Dec 2026). Reused, working code: `Ypala2024/tidemark` → `netlify/functions/alerts.mjs`.
