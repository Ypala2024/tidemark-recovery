# OpenFEMA: Disaster Declarations Summaries v2

- **Endpoint:** `https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries`
- **Key:** none. Free, public. Refreshes about every 20 minutes (`R/PT20M`).
- **Query language:** OData: `$filter`, `$orderby`, `$top`, `$skip`, `$select`. Strings in single quotes.
- **Terms:** cite FEMA as the source (OpenFEMA Terms and Conditions, "Citing Data").

## Query we use
```
GET /api/open/v2/DisasterDeclarationsSummaries
  ?$filter=state eq 'FL' and fipsCountyCode eq '111' and declarationDate ge '2025-01-01T00:00:00.000Z'
  &$orderby=declarationDate desc
  &$select=femaDeclarationString,declarationType,declarationDate,incidentType,declarationTitle,
           ihProgramDeclared,iaProgramDeclared,paProgramDeclared,incidentBeginDate,incidentEndDate,
           designatedArea,lastIAFilingDate,designatedIncidentTypes
  &$top=20
```
Also check statewide designations: `fipsCountyCode eq '000'`.

## Fields that matter
| Field | Meaning for the user |
|---|---|
| `femaDeclarationString` | e.g. `DR-4957-FL`, used for links to fema.gov/disaster/4957 |
| `declarationType` | DR = major disaster, EM = emergency, FM = fire management |
| `ihProgramDeclared` / `iaProgramDeclared` | **Either true → individual help is available** (FEMA FAQ says use both) |
| `lastIAFilingDate` | Last day to apply for Individual Assistance |
| `designatedArea` | County name as FEMA writes it |
| `designatedIncidentTypes` | Codes: H hurricane, F flood, W severe storm, 4 tropical storm… |

## Real sample (retrieved 13 Dec 2026)
```json
{"femaDeclarationString":"DR-4957-FL","declarationType":"DR","declarationDate":"2026-11-26T00:00:00.000Z",
 "incidentType":"Flood","declarationTitle":"SEVERE STORMS AND FLOODING","ihProgramDeclared":true,
 "iaProgramDeclared":false,"paProgramDeclared":true,"incidentBeginDate":"2026-11-16T00:00:00.000Z",
 "fipsCountyCode":"127","designatedArea":"Volusia County","lastIAFilingDate":"2027-01-25T00:00:00.000Z",
 "designatedIncidentTypes":"F,W"}
```
Same disaster for Indian River and Putnam counties showed `ihProgramDeclared:false`, i.e. public assistance only. **One disaster can give different help to different counties**, so the app must read the row for the user's county.

## Caching
Data refreshes every ~20 min, so the function sends `Cache-Control: public, max-age=600`.

Sources: https://www.fema.gov/openfema-data-page/disaster-declarations-summaries-v2 · https://www.fema.gov/about/openfema/terms-conditions · https://www.fema.gov/about/openfema/faq

Retrieved: 13 Dec 2026
