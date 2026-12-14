import test from "node:test";
import assert from "node:assert/strict";
import { computeDeadlines, addMonths, addDays, isoDate, statusFor, formatDate, parseDate, DISCLAIMER, STATUTE_YEAR } from "../../public/js/deadlines.js";

const TODAY = "2026-12-14";
const scenario = (extra = {}) => computeDeadlines({ dateOfLoss: "2026-10-09", dateReported: "2026-10-12", today: TODAY, ...extra });
const byKey = (r) => Object.fromEntries(r.items.map((i) => [i.key, i]));

test("Celeste's scenario: report claim by 9 Oct 2027 (§627.70132(2)), status done", () => {
  const n = byKey(scenario()).notice;
  assert.equal(n.due, "2027-10-09");
  assert.equal(n.dateLine, "By 9 Oct 2027");
  assert.equal(n.status, "done");
  assert.match(n.text, /You reported on 12 Oct 2026\./);
  assert.equal(n.statute, "§627.70132(2), 2025 Florida Statutes");
});

test("reopen a claim: 9 Oct 2027, upcoming", () => {
  const r = byKey(scenario()).reopen;
  assert.equal(r.due, "2027-10-09");
  assert.equal(r.status, "upcoming");
  assert.equal(r.daysLeft, 299);
});

test("supplemental claim: 9 Apr 2028 (18 months), upcoming, 482 days", () => {
  const s = byKey(scenario()).supplemental;
  assert.equal(s.due, "2028-04-09");
  assert.equal(s.status, "upcoming");
  assert.equal(s.daysLeft, 482);
});

test("insurer acknowledges by 19 Oct 2026 (§627.70131(1)(a)): passed, with ask-in-writing wording", () => {
  const a = byKey(scenario()).ack;
  assert.equal(a.due, "2026-10-19");
  assert.equal(a.status, "passed");
  assert.equal(a.daysLeft, -56);
  assert.equal(a.text, "Your insurer must acknowledge your claim within 7 days of getting it. This date has passed. If you haven't heard back, ask your insurer in writing.");
  assert.equal(a.statute, "§627.70131(1)(a), 2025 Florida Statutes");
});

test("insurer pays or denies by 11 Dec 2026 (§627.70131(7)(a)): passed 3 days ago", () => {
  const p = byKey(scenario()).payDeny;
  assert.equal(p.due, "2026-12-11");
  assert.equal(p.status, "passed");
  assert.equal(p.daysLeft, -3);
  assert.match(p.text, /^Your insurer must pay or deny your claim, in writing, within 60 days of your notice\./);
});

test("31 Aug 2026 + 18 months clamps to 29 Feb 2028 (leap year)", () => {
  assert.equal(isoDate(addMonths("2026-08-31", 18)), "2028-02-29");
  const s = byKey(computeDeadlines({ dateOfLoss: "2026-08-31", today: TODAY })).supplemental;
  assert.equal(s.due, "2028-02-29");
});

test("calendar-month clamping edge cases", () => {
  assert.equal(isoDate(addMonths("2026-08-31", 12)), "2027-08-31");
  assert.equal(isoDate(addMonths("2028-02-29", 12)), "2029-02-28");
  assert.equal(isoDate(addMonths("2027-01-31", 1)), "2027-02-28");
  assert.equal(isoDate(addMonths("2026-03-31", 18)), "2027-09-30");
  assert.equal(isoDate(addDays("2026-12-25", 7)), "2027-01-01");
});

test("proof-of-loss unknown: investigate and inspect wait on a date, no date computed", () => {
  const r = byKey(scenario());
  for (const k of ["investigate", "inspect"]) {
    assert.equal(r[k].status, "waiting");
    assert.equal(r[k].due, null);
    assert.equal(r[k].dateLine, "Waiting on a date");
    assert.match(r[k].text, /Add that date to see the deadline\.$/);
  }
  assert.equal(r.investigate.statute, "§627.70131(3)(a), 2025 Florida Statutes");
  assert.equal(r.inspect.statute, "§627.70131(3)(b), 2025 Florida Statutes");
});

test("proof-of-loss known: +7 and +30 calendar days", () => {
  const r = byKey(scenario({ proofOfLossDate: "2026-12-01" }));
  assert.equal(r.investigate.due, "2026-12-08");
  assert.equal(r.investigate.status, "passed");
  assert.equal(r.inspect.due, "2026-12-31");
  assert.equal(r.inspect.status, "soon");
});

test("insurer estimate §627.70131(3)(e): waiting without a date, +7 days with one", () => {
  assert.equal(byKey(scenario()).estimate.status, "waiting");
  assert.equal(byKey(scenario()).estimate.statute, "§627.70131(3)(e), 2025 Florida Statutes");
  const e = byKey(scenario({ estimateDate: "2026-12-10" })).estimate;
  assert.equal(e.due, "2026-12-17");
  assert.equal(e.status, "soon");
});

test("not reported yet: notice is not done, insurer clocks wait on a date", () => {
  const r = byKey(computeDeadlines({ dateOfLoss: "2026-10-09", today: TODAY }));
  assert.equal(r.notice.status, "upcoming");
  assert.equal(r.ack.status, "waiting");
  assert.equal(r.payDeny.status, "waiting");
});

test("status rules: passed < today, soon <= 30 days (today counts as soon), else upcoming", () => {
  assert.equal(statusFor(parseDate("2026-12-13"), parseDate(TODAY)), "passed");
  assert.equal(statusFor(parseDate("2026-12-14"), parseDate(TODAY)), "soon");
  assert.equal(statusFor(parseDate("2027-01-13"), parseDate(TODAY)), "soon");
  assert.equal(statusFor(parseDate("2027-01-14"), parseDate(TODAY)), "upcoming");
});

test("every row has a statute or source; the disclaimer and statute year are exact", () => {
  const r = scenario();
  assert.equal(r.items.length, 9);
  for (const it of r.items) assert.ok(it.statute && it.text && it.title && it.status, it.key);
  assert.equal(DISCLAIMER, "General information, not legal advice. Your policy may have other deadlines. Talk to your insurer or a licensed professional.");
  assert.equal(r.disclaimer, DISCLAIMER);
  assert.equal(STATUTE_YEAR, "2025 Florida Statutes");
  assert.equal(r.header, "Date of loss: 9 Oct 2026. For storms, the date of loss is the landfall date or the date NOAA verifies the event. §627.70132(3), 2025 Florida Statutes.");
});

test("FEMA row: depends on county / open with date / open without date / statewide", () => {
  assert.equal(byKey(scenario()).fema.dateLine, "Depends on your county");
  assert.equal(byKey(scenario()).fema.chip, "Not known yet");
  const open = byKey(scenario({ fema: { state: "open", scope: "county", lastIAFilingDate: "2027-01-25T00:00:00.000Z" } })).fema;
  assert.equal(open.dateLine, "Apply by 25 Jan 2027");
  assert.equal(open.daysLeft, 42);
  assert.equal(open.status, "upcoming");
  assert.match(open.statute, /not endorsed by FEMA/);
  const noDate = byKey(scenario({ fema: { state: "open", scope: "county", lastIAFilingDate: null } })).fema;
  assert.equal(noDate.dateLine, "Last day not set by FEMA yet");
  const sw = byKey(scenario({ fema: { state: "open", scope: "statewide", lastIAFilingDate: null } })).fema;
  assert.match(sw.text, /open statewide/);
});

test("bad input is refused with a plain message", () => {
  assert.equal(computeDeadlines({ today: TODAY }).ok, false);
  assert.equal(computeDeadlines({ dateOfLoss: "2026-02-30", today: TODAY }).ok, false);
  const r = computeDeadlines({ dateOfLoss: "2026-10-09", dateReported: "2026-10-01", today: TODAY });
  assert.equal(r.ok, false);
  assert.match(r.error, /before the date of loss/);
});

test("F1: date of loss after today is refused, field dateOfLoss", () => {
  const r = computeDeadlines({ dateOfLoss: "2026-12-15", today: TODAY });
  assert.deepEqual(r, { ok: false, error: "The date of loss can't be after today.", field: "dateOfLoss", disclaimer: DISCLAIMER });
  assert.equal(computeDeadlines({ dateOfLoss: "2026-12-14", today: TODAY }).ok, true, "today itself is allowed");
});

test("F1: missing date of loss and bad today name their field", () => {
  assert.equal(computeDeadlines({ today: TODAY }).field, "dateOfLoss");
  assert.equal(computeDeadlines({ dateOfLoss: "2026-10-09" }).field, "today");
});

test("F1: date reported after today is refused, field dateReported", () => {
  const r = scenario({ dateReported: "2026-12-15" });
  assert.deepEqual(r, { ok: false, error: "The date you reported can't be after today. Check it and try again.", field: "dateReported", disclaimer: DISCLAIMER });
  assert.equal(scenario({ dateReported: TODAY }).ok, true);
});

test("F1: date reported before date of loss names field dateReported", () => {
  const r = scenario({ dateReported: "2026-10-01" });
  assert.equal(r.field, "dateReported");
  assert.equal(r.error, "The date you reported is before the date of loss. Check both dates.");
});

test("F1: proof-of-loss and estimate dates after today are refused", () => {
  for (const field of ["proofOfLossDate", "estimateDate"]) {
    const r = scenario({ [field]: "2027-01-02" });
    assert.deepEqual(r, { ok: false, error: "This date can't be after today.", field, disclaimer: DISCLAIMER }, field);
    assert.equal(scenario({ [field]: TODAY }).ok, true, field);
  }
});

test("F1: proof-of-loss and estimate dates before the date of loss are refused", () => {
  for (const field of ["proofOfLossDate", "estimateDate"]) {
    const r = scenario({ [field]: "2026-10-08" });
    assert.deepEqual(r, { ok: false, error: "This date is before the date of loss. Check both dates.", field, disclaimer: DISCLAIMER }, field);
    assert.equal(scenario({ [field]: "2026-10-09" }).ok, true, field);
  }
});

test("N1: passed homeowner rows add talk-to-a-professional wording; done and upcoming rows do not", () => {
  // loss 20 Jun 2025: notice/reopen 20 Jun 2026 (passed), supplemental 20 Dec 2026 (soon)
  const old = byKey(computeDeadlines({ dateOfLoss: "2025-06-20", today: TODAY }));
  const tail = " This date has passed. Talk to your insurer or a licensed professional about your options.";
  for (const k of ["notice", "reopen"]) {
    assert.equal(old[k].status, "passed", k);
    assert.ok(old[k].text.endsWith(tail), k);
  }
  assert.equal(old.supplemental.status, "soon");
  assert.ok(!old.supplemental.text.includes("This date has passed"));
  const r = byKey(scenario());
  assert.equal(r.notice.status, "done");
  assert.ok(!r.notice.text.includes("This date has passed"));
  assert.ok(!r.reopen.text.includes("This date has passed"));
});

const fema = (f) => byKey(scenario({ fema: f })).fema;

test("FEMA open (county): names the disaster and declaration, apply by date", () => {
  const r = fema({ state: "open", scope: "county", lastIAFilingDate: "2027-01-25", countyName: "Lee", title: "Hurricane Nadia", declaration: "DR-4957-FL" });
  assert.equal(r.text, "FEMA help is open for your county for Hurricane Nadia (DR-4957-FL). Apply at disasterassistance.gov.");
  assert.equal(r.dateLine, "Apply by 25 Jan 2027");
  assert.equal(r.status, "upcoming");
});

test("FEMA open (statewide): says statewide in Florida; all-caps title is tidied", () => {
  const r = fema({ state: "open", scope: "statewide", lastIAFilingDate: null, title: "HURRICANE NADIA", declaration: "DR-4957-FL" });
  assert.equal(r.text, "FEMA help is open statewide in Florida for Hurricane Nadia (DR-4957-FL). Apply at disasterassistance.gov.");
  assert.equal(r.status, "waiting");
  assert.equal(r.chip, "Not set yet");
});

test("FEMA open: missing title or declaration is left out gracefully", () => {
  assert.equal(fema({ state: "open", scope: "county", declaration: "DR-4957-FL" }).text, "FEMA help is open for your county (DR-4957-FL). Apply at disasterassistance.gov.");
  assert.equal(fema({ state: "open", scope: "county", title: "Hurricane Nadia" }).text, "FEMA help is open for your county for Hurricane Nadia. Apply at disasterassistance.gov.");
  assert.equal(fema({ state: "open", scope: "county" }).text, "FEMA help is open for your county. Apply at disasterassistance.gov.");
});

test("FEMA closed: last day was <date>, status passed", () => {
  const r = fema({ state: "closed", scope: "county", lastIAFilingDate: "2026-11-30", countyName: "Lee", title: "Hurricane Nadia", declaration: "DR-4957-FL" });
  assert.equal(r.text, "The last day to apply for FEMA individual help in your county was 30 Nov 2026. Check the FEMA disaster page in case the date was extended.");
  assert.equal(r.status, "passed");
  assert.equal(r.dateLine, "Last day was 30 Nov 2026");
  assert.equal(r.daysLeft, -14);
  assert.equal(fema({ state: "closed" }).status, "passed");
});

test("FEMA no-individual-help, none, unreachable: plain wording, waiting chip", () => {
  const n = fema({ state: "no-individual-help", countyName: "Lee", scope: "county" });
  assert.match(n.text, /FEMA hasn't added individual help for your county yet\. Check the Home screen for updates\./);
  assert.equal(n.status, "waiting");
  const none = fema({ state: "none", countyName: "Lee" });
  assert.match(none.text, /No FEMA declaration for your county yet\. Declarations can come later, so check back\./);
  assert.equal(none.status, "waiting");
  const u = fema({ state: "unreachable" });
  assert.equal(u.text, "Couldn't reach FEMA. That doesn't mean help isn't open.");
  assert.equal(u.status, "waiting");
  for (const s of [u.text, u.dateLine, u.chip]) assert.ok(!/not declared/i.test(s), s);
});

test("FEMA no county picked (null/undefined): pick your county", () => {
  for (const f of [null, undefined]) {
    const r = fema(f);
    assert.match(r.text, /Pick your county to check\./);
    assert.equal(r.chip, "Not known yet");
  }
});

test("formatDate uses the 9 Oct 2027 style", () => {
  assert.equal(formatDate("2027-10-09"), "9 Oct 2027");
  assert.equal(formatDate("2027-01-25T00:00:00.000Z"), "25 Jan 2027");
});
