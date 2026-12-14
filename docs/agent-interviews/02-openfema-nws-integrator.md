# Agent interview 2: openfema-nws-integrator (Dale)

Date: 2026-12-14

**Owner's question:** Show me the exact OpenFEMA URL you would call for Volusia County, Florida, the fields we use, a short real sample of the response, and how you decide whether FEMA individual help is open there. Then do the same for NWS alerts for St. Lucie County.

---

**Live fetch status:** BLOCKED. The agent proxy returned 403 for both www.fema.gov and api.weather.gov. Nothing below is live. The only real data is the FEMA sample in the knowledge folder. No repo files were changed.

**Discrepancy to fix:** the knowledge docs say the skill's $select omits `disasterNumber` and `fipsCountyCode`. The skill's own rules need both (link `/disaster/<disasterNumber>`, and picking the county row vs the 000 row). `knowledge/.../examples/build-fema-url.mjs` includes them, so I added them. The skill's field list should be updated.

## A) OpenFEMA, Volusia (FIPS 127)

**1. URL.** The date is today (2026-12-14) minus 2 years.

Readable:
```
https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries
 ?$filter=state eq 'FL' and (fipsCountyCode eq '127' or fipsCountyCode eq '000') and declarationDate ge '2024-12-14T00:00:00.000Z'
 &$orderby=declarationDate desc
 &$top=20
 &$select=femaDeclarationString,disasterNumber,fipsCountyCode,declarationType,declarationDate,incidentType,declarationTitle,ihProgramDeclared,iaProgramDeclared,paProgramDeclared,incidentBeginDate,incidentEndDate,designatedArea,lastIAFilingDate,designatedIncidentTypes
```
Encoded:
```
https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries?%24filter=state+eq+%27FL%27+and+%28fipsCountyCode+eq+%27127%27+or+fipsCountyCode+eq+%27000%27%29+and+declarationDate+ge+%272024-12-14T00%3A00%3A00.000Z%27&%24orderby=declarationDate+desc&%24top=20&%24select=femaDeclarationString%2CdisasterNumber%2CfipsCountyCode%2CdeclarationType%2CdeclarationDate%2CincidentType%2CdeclarationTitle%2CihProgramDeclared%2CiaProgramDeclared%2CpaProgramDeclared%2CincidentBeginDate%2CincidentEndDate%2CdesignatedArea%2ClastIAFilingDate%2CdesignatedIncidentTypes
```
No key is needed.

**2. Fields**
- `femaDeclarationString`: for example DR-4957-FL. It is the grouping key.
- `disasterNumber`: used for the link fema.gov/disaster/<n>.
- `fipsCountyCode`: 127 is the county row. 000 is the statewide row.
- `declarationType`: DR is a major disaster, EM an emergency, FM fire management.
- `declarationDate`: used to sort newest first.
- `incidentType` and `declarationTitle`: the plain-language label.
- `ihProgramDeclared` and `iaProgramDeclared`: either true means individual help.
- `paProgramDeclared`: public assistance, which goes to governments and is not individual help.
- `incidentBeginDate` and `incidentEndDate`: the incident window.
- `designatedArea`: the county name as FEMA writes it.
- `lastIAFilingDate`: the last day to apply for Individual Assistance.
- `designatedIncidentTypes`: codes such as F for flood and W for severe storm.

**3. Sample.** Source: `knowledge/openfema-nws-integrator/docs/openfema-dds-v2.md` and `docs/02-openfema-api.md`, retrieved 13 Dec 2026. This is one real row, not two or three. It is not a live fetch.
```json
{"femaDeclarationString":"DR-4957-FL","declarationType":"DR","declarationDate":"2026-11-26T00:00:00.000Z",
 "incidentType":"Flood","declarationTitle":"SEVERE STORMS AND FLOODING","ihProgramDeclared":true,
 "iaProgramDeclared":false,"paProgramDeclared":true,"incidentBeginDate":"2026-11-16T00:00:00.000Z",
 "fipsCountyCode":"127","designatedArea":"Volusia County","lastIAFilingDate":"2027-01-25T00:00:00.000Z",
 "designatedIncidentTypes":"F,W"}
```
The knowledge folder also records that Indian River and Putnam counties had `ihProgramDeclared:false` for the same disaster, so they have public assistance only. The only other real data is a trimmed Indian River row in `examples/individual-help.mjs`. It has `ih=false`, `ia=false` and `lastIAFilingDate` 2027-01-25. It has no 000 row for Volusia and no `incidentEndDate`.

**4. Rule for "individual help open"**
1. Group rows by `femaDeclarationString` (the same as `disasterNumber`) and list the newest first.
2. For each disaster, use the row whose `fipsCountyCode` is the user's county (127). Open means `(ihProgramDeclared || iaProgramDeclared)` is true on that row. Never infer it from another county's row.
3. The statewide 000 row is also fetched and checked. If the county has no row for a disaster but the 000 row has IH or IA true, I would show it as statewide. This is my reading. The docs say only "check statewide too" and do not say how to merge. Please confirm it with Marlowe or the owner.
4. Check the deadline using `lastIAFilingDate`:
   - Null: open, because FEMA has not set a deadline yet. Show "deadline not set".
   - Today or later: open.
   - Before today: closed.
   - The skill and code use `>= today`. The example code compares against midnight UTC, so a deadline falling on today's date counts as open.
5. `incidentEndDate` is display only. The skill and code do not use it to decide whether help is open. An empty `incidentEndDate` means the incident is ongoing. Do not let it close or open help.
6. Link to `https://www.fema.gov/disaster/<disasterNumber>`. Apply at `https://www.disasterassistance.gov`.
7. Cite "Source: FEMA OpenFEMA, Disaster Declarations Summaries v2". Add "This product uses the FEMA OpenFEMA API but is not endorsed by FEMA."
8. Cache 10 minutes. On error return 502 `{error, source:"FEMA OpenFEMA"}`.

**Result for the sample.** DR-4957-FL, Volusia row: `ihProgramDeclared` is true, and `lastIAFilingDate` 2027-01-25 is after today (2026-12-14). Individual help is OPEN, and the apply-by date is 25 Jan 2027, about 42 days away.

## B) NWS alerts, St. Lucie (FIPS 111, SAME 012111)

**1. URL and headers.** The skill uses the state-wide call and filters by SAME. It does not use a zone call.
```
GET https://api.weather.gov/alerts/active?area=FL
User-Agent: TidemarkRecovery/1.0 (class project; contact via GitHub Ypala2024)
Accept: application/geo+json
```
- The skill's User-Agent already uses a GitHub handle, not an email. A configurable form would be `TidemarkRecovery/1.0 (class project; contact: ${NWS_CONTACT})`. That would be a new env var, so it needs the owner's approval.
- Never add a `limit` parameter, because it returns 400.
- The zone alternative `alerts/active?zone=FLZ...` is not in our skill or docs. I am not recommending it.

**2. Fields kept**
- `event`, `headline`, `severity`, `urgency`, `areaDesc`, `effective`.
- `ends`, falling back to `expires`.
- `instruction`, cut to the first 400 characters.
- `geocode.SAME`, used for filtering only.

**3. Sample.** This is blocked and not live. The knowledge folder has no real alert sample, only the format description and SAME example (`012111` is St. Lucie). I will not invent one. A real sample needs the host allowed or a capture from the tidemark repo's `netlify/functions/alerts.mjs` output.

**4. Filtering**
- **County:** keep features where `properties.geocode.SAME` includes `'012'+'111'`, which is `012111`.
- **Sort:** by severity rank Extreme > Severe > Moderate > Minor > Unknown, then by `effective`, newest first.
- **Expired:** drop an alert if `ends||expires` is before now. The skill does not spell out this step, but `/alerts/active` should already exclude most expired alerts. This is a recommended extra check, not a documented one.
- **Output:** cache 2 minutes. Credit "Source: National Weather Service". On error return 502 `{error, source:"National Weather Service"}`.

## Next

Hand this back to Marlowe (orchestrator). I suggest it goes to the function builder or netlify agent to implement `/api/fema` and `/api/alerts`. Give the QA or testing agent the three open items: the skill's `$select` omits `disasterNumber` and `fipsCountyCode`, the statewide 000 merge rule needs confirming, and the expired-alert filter should be added. The owner needs to allow fema.gov and api.weather.gov if live samples are wanted.

---

*Saved by the main session from Dale's report: the agent's own write was blocked by its brief ("do not create or change any repo files").*
