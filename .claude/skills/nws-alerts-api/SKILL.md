---
name: nws-alerts-api
description: How we call the National Weather Service active alerts API and filter to one Florida county. Use for any weather-alert code.
---

# nws-alerts-api

- `GET https://api.weather.gov/alerts/active?area=FL` with headers `User-Agent: TidemarkRecovery/1.0 (class project; contact: ${NWS_CONTACT})` and `Accept: application/geo+json`. The contact comes from the `NWS_CONTACT` env var (approved, D12); if it is unset the fallback is `contact via GitHub Ypala2024`.
- No `limit` parameter (400 error).
- County match: `properties.geocode.SAME` includes `'012' + fips`.
- Keep: event, headline, severity, urgency, areaDesc, effective, ends||expires, instruction (first 400 chars).
- Drop expired alerts: `ends || expires` before now (D12). The browser drops them again from cached copies.
- Sort Extreme > Severe > Moderate > Minor > Unknown, then by `effective` newest.
- Cache 2 minutes. Credit "Source: National Weather Service".
- Code: `netlify/lib/alerts-rules.mjs`, `netlify/functions/alerts.mjs`. Tests: `tests/unit/alerts.test.mjs`.
