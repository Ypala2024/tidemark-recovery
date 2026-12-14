import test from "node:test";
import assert from "node:assert/strict";
import { buildFemaUrl, summarizeFema, validFips, sinceDate, FEMA_FIELDS } from "../../netlify/lib/fema-rules.mjs";
import { makeFemaHandler } from "../../netlify/functions/fema.mjs";
import { VOLUSIA, INDIAN_RIVER, STATEWIDE_IH, OLD_CLOSED } from "../fixtures/fema-rows.mjs";

const TODAY = "2026-12-14";

test("URL: county OR 000, 2 years back, newest first, top 20, includes disasterNumber + fipsCountyCode", () => {
  const u = new URL(buildFemaUrl("127", new Date("2026-12-14T15:00:00Z")));
  assert.equal(u.origin + u.pathname, "https://www.fema.gov/api/open/v2/DisasterDeclarationsSummaries");
  assert.equal(u.searchParams.get("$filter"), "state eq 'FL' and (fipsCountyCode eq '127' or fipsCountyCode eq '000') and declarationDate ge '2024-12-14T00:00:00.000Z'");
  assert.equal(u.searchParams.get("$orderby"), "declarationDate desc");
  assert.equal(u.searchParams.get("$top"), "20");
  const sel = u.searchParams.get("$select").split(",");
  for (const f of ["disasterNumber", "fipsCountyCode", "lastIAFilingDate", "ihProgramDeclared", "iaProgramDeclared"]) assert.ok(sel.includes(f), f);
  assert.deepEqual(sel, FEMA_FIELDS);
  assert.equal(sinceDate(new Date("2026-12-14T00:00:00Z")), "2024-12-14T00:00:00.000Z");
});

test("fips validation: 3 digits only, never 000, no injection", () => {
  for (const ok of ["001", "086", "127", "133"]) assert.ok(validFips(ok));
  for (const bad of ["000", "12", "1271", "12a", "' or 1 eq 1", "", null]) assert.equal(validFips(bad), false);
  assert.throws(() => buildFemaUrl("127' or '1"));
});

test("real sample: Volusia DR-4957-FL individual help OPEN, apply by 2027-01-25", () => {
  const s = summarizeFema([VOLUSIA], "127", TODAY);
  assert.equal(s.state, "open");
  assert.equal(s.headline.scope, "county");
  assert.equal(s.headline.lastIAFilingDate, "2027-01-25");
  assert.equal(s.headline.disasterNumber, 4957);
  assert.equal(s.headline.femaUrl, "https://www.fema.gov/disaster/4957");
});

test("real sample: Indian River same disaster has no individual help (never inferred from another county)", () => {
  const s = summarizeFema([VOLUSIA, INDIAN_RIVER], "061", TODAY);
  assert.equal(s.state, "no-individual-help");
  assert.equal(s.declarations.length, 1);
});

test("statewide rule (D12): county has no row but 000 row has individual help -> statewide open", () => {
  const s = summarizeFema([STATEWIDE_IH], "001", TODAY);
  assert.equal(s.state, "open");
  assert.equal(s.headline.scope, "statewide");
  assert.equal(s.headline.lastIAFilingDate, null); // FEMA hasn't set it: open, "not set yet"
});

test("county row wins over the 000 row for the same disaster", () => {
  const countyNo = { ...STATEWIDE_IH, fipsCountyCode: "061", ihProgramDeclared: false };
  const s = summarizeFema([STATEWIDE_IH, countyNo], "061", TODAY);
  assert.equal(s.state, "no-individual-help");
  assert.equal(s.headline.scope, "county");
});

test("other disaster statewide open + this county PA-only -> open statewide headline", () => {
  const s = summarizeFema([INDIAN_RIVER, STATEWIDE_IH], "061", TODAY);
  assert.equal(s.state, "open");
  assert.equal(s.headline.femaDeclarationString, "DR-4900-FL");
  assert.equal(s.declarations.length, 2);
});

test("lastIAFilingDate passed -> closed; today -> still open", () => {
  assert.equal(summarizeFema([OLD_CLOSED], "111", TODAY).state, "closed");
  const today = { ...VOLUSIA, lastIAFilingDate: "2026-12-14T00:00:00.000Z" };
  assert.equal(summarizeFema([today], "127", TODAY).state, "open");
});

test("no rows -> none; junk rows ignored; rows for other counties ignored", () => {
  assert.equal(summarizeFema([], "005", TODAY).state, "none");
  assert.equal(summarizeFema([null, 3, {}, { ...VOLUSIA, fipsCountyCode: "009" }], "005", TODAY).state, "none");
});

test("/api/fema: upstream failure -> 502 'Couldn't reach FEMA', never 'not declared'", async () => {
  const h = makeFemaHandler({ fetchImpl: async () => { throw new Error("ECONNRESET"); } });
  const res = await h(new Request("https://x/api/fema?fips=127"));
  assert.equal(res.status, 502);
  const body = await res.json();
  assert.equal(body.error, "Couldn't reach FEMA");
  assert.equal(body.source, "FEMA OpenFEMA, Disaster Declarations Summaries v2");
  assert.doesNotMatch(JSON.stringify(body), /not declared/i);
  const h2 = makeFemaHandler({ fetchImpl: async () => new Response("oops", { status: 500 }) });
  assert.equal((await h2(new Request("https://x/api/fema?fips=127"))).status, 502);
});

test("/api/fema: bad fips -> 400 without calling FEMA; ok -> 200 with 10-minute cache", async () => {
  let called = 0;
  const h = makeFemaHandler({
    fetchImpl: async (url) => { called++; assert.match(url, /fipsCountyCode\+eq\+%27127%27/); return Response.json({ DisasterDeclarationsSummaries: [VOLUSIA] }); },
    now: () => new Date("2026-12-14T15:00:00Z"),
  });
  assert.equal((await h(new Request("https://x/api/fema?fips=12"))).status, 400);
  assert.equal(called, 0);
  const res = await h(new Request("https://x/api/fema?fips=127"));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "public, max-age=600");
  const body = await res.json();
  assert.equal(body.state, "open");
  assert.equal(body.applyUrl, "https://www.disasterassistance.gov");
  assert.match(body.cite, /not endorsed by FEMA/);
});
