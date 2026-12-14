// OpenFEMA fixtures. VOLUSIA and INDIAN_RIVER are the real DR-4957-FL rows from
// docs/02-openfema-api.md and knowledge/openfema-nws-integrator (retrieved 13 Dec 2026).
// The statewide and "closed" rows are synthetic, built to test the rules.

export const VOLUSIA = {
  femaDeclarationString: "DR-4957-FL", disasterNumber: 4957, declarationType: "DR", declarationDate: "2026-11-26T00:00:00.000Z",
  incidentType: "Flood", declarationTitle: "SEVERE STORMS AND FLOODING", ihProgramDeclared: true,
  iaProgramDeclared: false, paProgramDeclared: true, incidentBeginDate: "2026-11-16T00:00:00.000Z",
  fipsCountyCode: "127", designatedArea: "Volusia County", lastIAFilingDate: "2027-01-25T00:00:00.000Z",
  designatedIncidentTypes: "F,W",
};

export const INDIAN_RIVER = {
  ...VOLUSIA, fipsCountyCode: "061", designatedArea: "Indian River County", ihProgramDeclared: false, iaProgramDeclared: false,
};

export const STATEWIDE_IH = {
  femaDeclarationString: "DR-4900-FL", disasterNumber: 4900, declarationType: "DR", declarationDate: "2026-10-12T00:00:00.000Z",
  incidentType: "Hurricane", declarationTitle: "HURRICANE TEST", ihProgramDeclared: true, iaProgramDeclared: false,
  paProgramDeclared: true, incidentBeginDate: "2026-10-08T00:00:00.000Z", fipsCountyCode: "000", designatedArea: "Statewide",
  lastIAFilingDate: null, designatedIncidentTypes: "H",
};

export const OLD_CLOSED = {
  femaDeclarationString: "DR-4800-FL", disasterNumber: 4800, declarationType: "DR", declarationDate: "2025-09-01T00:00:00.000Z",
  incidentType: "Hurricane", declarationTitle: "HURRICANE OLD", ihProgramDeclared: true, iaProgramDeclared: true,
  paProgramDeclared: true, incidentBeginDate: "2025-08-28T00:00:00.000Z", fipsCountyCode: "111", designatedArea: "St. Lucie County",
  lastIAFilingDate: "2025-11-01T00:00:00.000Z", designatedIncidentTypes: "H",
};

export const ROWS_BY_FIPS = {
  "127": [VOLUSIA],
  "061": [INDIAN_RIVER, STATEWIDE_IH],
  "001": [STATEWIDE_IH],
  "111": [OLD_CLOSED],
  "005": [],
};
