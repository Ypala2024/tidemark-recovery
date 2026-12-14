// Builds the exact OpenFEMA query used by /api/fema for one Florida county.
export function femaUrl(fips, since = "2025-01-01T00:00:00.000Z") {
  if (!/^\d{3}$/.test(fips)) throw new Error("fips must be 3 digits");
  const p = new URLSearchParams({
    $filter: `state eq 'FL' and (fipsCountyCode eq '${fips}' or fipsCountyCode eq '000') and declarationDate ge '${since}'`,
    $orderby: "declarationDate desc",
    $top: "20",
    $select: "femaDeclarationString,disasterNumber,fipsCountyCode,declarationType,declarationDate,incidentType,declarationTitle,ihProgramDeclared,iaProgramDeclared,paProgramDeclared,incidentBeginDate,incidentEndDate,designatedArea,lastIAFilingDate,designatedIncidentTypes",
  });
  return "https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries?" + p.toString();
}
console.log(femaUrl("127"));
