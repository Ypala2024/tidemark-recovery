// OpenFEMA Disaster Declarations Summaries v2: query + "is individual help open?" rules.
// Skill: .claude/skills/openfema-api. Decisions D12 (statewide 000 rule) and D13 (unreachable wording).

export const FEMA_ENDPOINT = "https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries";
export const FEMA_SOURCE = "FEMA OpenFEMA, Disaster Declarations Summaries v2";
export const FEMA_CITE = "Source: FEMA OpenFEMA, Disaster Declarations Summaries v2. This product uses the FEMA OpenFEMA API but is not endorsed by FEMA.";
export const APPLY_URL = "https://www.disasterassistance.gov";

export const FEMA_FIELDS = [
  "femaDeclarationString", "disasterNumber", "fipsCountyCode", "declarationType", "declarationDate",
  "incidentType", "declarationTitle", "ihProgramDeclared", "iaProgramDeclared", "paProgramDeclared",
  "incidentBeginDate", "incidentEndDate", "designatedArea", "lastIAFilingDate", "designatedIncidentTypes",
];

export function validFips(fips) {
  return typeof fips === "string" && /^\d{3}$/.test(fips) && fips !== "000";
}

/** Today minus 2 years at UTC midnight, as OpenFEMA wants it. */
export function sinceDate(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear() - 2, now.getUTCMonth(), now.getUTCDate()));
  return d.toISOString();
}

export function buildFemaUrl(fips, now = new Date()) {
  if (!validFips(fips)) throw new Error("fips must be 3 digits");
  const p = new URLSearchParams({
    $filter: `state eq 'FL' and (fipsCountyCode eq '${fips}' or fipsCountyCode eq '000') and declarationDate ge '${sinceDate(now)}'`,
    $orderby: "declarationDate desc",
    $top: "20",
    $select: FEMA_FIELDS.join(","),
  });
  return `${FEMA_ENDPOINT}?${p.toString()}`;
}

const day = (iso) => (typeof iso === "string" && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null);
const hasIndividualHelp = (r) => r?.ihProgramDeclared === true || r?.iaProgramDeclared === true;

function disasterNumberOf(row) {
  if (Number.isInteger(row.disasterNumber)) return row.disasterNumber;
  const m = String(row.femaDeclarationString || "").match(/-(\d+)-/);
  return m ? Number(m[1]) : null;
}

/**
 * Decide FEMA help for one county from OpenFEMA rows.
 * @param {object[]} rows  OpenFEMA DisasterDeclarationsSummaries rows (county + 000 rows)
 * @param {string} fips    3-digit county FIPS
 * @param {string} today   YYYY-MM-DD (Florida date)
 * @returns {{state:"open"|"closed"|"no-individual-help"|"none", headline:object|null, declarations:object[]}}
 */
export function summarizeFema(rows, fips, today) {
  const groups = new Map();
  for (const r of Array.isArray(rows) ? rows : []) {
    if (!r || typeof r !== "object" || !r.femaDeclarationString) continue;
    const g = groups.get(r.femaDeclarationString) || { county: null, statewide: null, newest: r.declarationDate || "" };
    if (r.fipsCountyCode === fips) g.county = r;
    else if (r.fipsCountyCode === "000") g.statewide = r;
    else continue;
    if ((r.declarationDate || "") > g.newest) g.newest = r.declarationDate;
    groups.set(r.femaDeclarationString, g);
  }

  const declarations = [];
  for (const [id, g] of groups) {
    if (!g.county && !g.statewide) continue;
    // Rule: use this county's row. Only when the county has no row do we look at the
    // statewide 000 row, and then only to report statewide individual help (D12).
    let row, scope;
    if (g.county) { row = g.county; scope = "county"; }
    else { row = g.statewide; scope = "statewide"; }
    const individual = hasIndividualHelp(row);
    const last = day(row.lastIAFilingDate);
    const deadlinePassed = !!(last && last < today);
    const n = disasterNumberOf(row);
    declarations.push({
      femaDeclarationString: id,
      disasterNumber: n,
      scope,
      title: row.declarationTitle || row.incidentType || id,
      declarationType: row.declarationType || null,
      incidentType: row.incidentType || null,
      declarationDate: day(row.declarationDate),
      incidentBeginDate: day(row.incidentBeginDate),
      incidentEndDate: day(row.incidentEndDate),
      designatedArea: row.designatedArea || null,
      individualHelp: individual,
      publicAssistance: row.paProgramDeclared === true,
      lastIAFilingDate: individual ? last : null,
      open: individual && !deadlinePassed,
      femaUrl: n ? `https://www.fema.gov/disaster/${n}` : "https://www.fema.gov/disaster/declarations",
    });
  }
  // Newest first; county rows before statewide rows on the same date.
  declarations.sort((a, b) => (b.declarationDate || "").localeCompare(a.declarationDate || "") || (a.scope === "county" ? -1 : 1));

  const open = declarations.find((d) => d.open);
  if (open) return { state: "open", headline: open, declarations };
  const closed = declarations.find((d) => d.individualHelp);
  if (closed) return { state: "closed", headline: closed, declarations };
  if (declarations.length) return { state: "no-individual-help", headline: declarations[0], declarations };
  return { state: "none", headline: null, declarations };
}

/** Florida's calendar date (America/New_York covers the peninsula; the panhandle is at most a day-edge off). */
export function floridaToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
