---
name: openfema-api
description: How Tidemark Recovery queries OpenFEMA Disaster Declarations Summaries v2 and decides whether FEMA individual help is open in a Florida county. Use when reading, changing or testing FEMA data code.
---

# openfema-api

## Request
`https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries` with OData:
- `$filter=state eq 'FL' and (fipsCountyCode eq '<fips>' or fipsCountyCode eq '000') and declarationDate ge '<2 years ago>'`
- `$orderby=declarationDate desc`, `$top=20`, `$select=` only the fields below.

## Fields
`femaDeclarationString, disasterNumber, fipsCountyCode, declarationType, declarationDate, incidentType, declarationTitle, ihProgramDeclared, iaProgramDeclared, paProgramDeclared, incidentBeginDate, incidentEndDate, designatedArea, lastIAFilingDate, designatedIncidentTypes`

(`disasterNumber` for the `/disaster/<n>` link; `fipsCountyCode` to tell the county row from the statewide `000` row. Decision D12.)

## Rules
1. Individual help open = `(ihProgramDeclared || iaProgramDeclared)` on **this county's row** and `lastIAFilingDate` is today or later (or null while FEMA has not set it).
2. Group rows by `femaDeclarationString`; show the newest first. The county's own row always wins. **If the county has no row for a disaster but the statewide `000` row has IH or IA, show "Statewide help is open"** (D12).
3. Link: `https://www.fema.gov/disaster/<disasterNumber>`; apply: `https://www.disasterassistance.gov`.
4. Cite: "Source: FEMA OpenFEMA, Disaster Declarations Summaries v2". This product uses the FEMA OpenFEMA API but is not endorsed by FEMA.
5. Cache 10 minutes. On error return 502 `{error: "Couldn't reach FEMA", source}`. The UI says "Couldn't reach FEMA", **never "not declared"** (D13).
6. Code: `netlify/lib/fema-rules.mjs`, `netlify/functions/fema.mjs`. Tests: `tests/unit/fema-rules.test.mjs`.
