// Claim clock: Florida property-claim deadlines (florida-claim-deadlines skill).
// Pure functions, no DOM. Used by claim.html and by tests/unit/deadlines.test.mjs.
// Any change here must pass the deadline tests (9 Oct 2027, 9 Apr 2028,
// 19 Oct 2026, 11 Dec 2026, 31 Aug 2026 + 18 months = 29 Feb 2028).

export const STATUTE_YEAR = "2025 Florida Statutes";
export const DISCLAIMER =
  "General information, not legal advice. Your policy may have other deadlines. Talk to your insurer or a licensed professional.";
export const FEMA_SOURCE = "Source: FEMA OpenFEMA, Disaster Declarations Summaries v2";
export const FEMA_NOT_ENDORSED = "This product uses the FEMA OpenFEMA API but is not endorsed by FEMA.";
export const SOON_DAYS = 30;

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_MS = 86400000;

/** Parse "YYYY-MM-DD" (or an ISO timestamp) into a UTC-midnight Date. Returns null if invalid. */
export function parseDate(value) {
  if (value instanceof Date) return isNaN(value) ? null : new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()));
  if (typeof value !== "string") return null;
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return null;
  return date;
}

/** "YYYY-MM-DD" for a UTC date. */
export function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

/** Today's date on the user's device, as "YYYY-MM-DD". */
export function localToday(now = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Calendar-month addition with clamping to the last day of the target month. */
export function addMonths(date, months) {
  const d = parseDate(date);
  const day = d.getUTCDate();
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return target;
}

/** Calendar-day addition. */
export function addDays(date, days) {
  const d = parseDate(date);
  return new Date(d.getTime() + days * DAY_MS);
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function daysBetween(from, to) {
  return Math.round((parseDate(to) - parseDate(from)) / DAY_MS);
}

/** "9 Oct 2027" */
export function formatDate(date) {
  const d = parseDate(date);
  if (!d) return "";
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** passed / soon / upcoming for a dated deadline. */
export function statusFor(due, today) {
  const left = daysBetween(today, due);
  if (left < 0) return "passed";
  if (left <= SOON_DAYS) return "soon";
  return "upcoming";
}

export const STATUS_LABELS = {
  done: "Done",
  passed: "Passed",
  soon: "Soon",
  upcoming: "Upcoming",
  waiting: "Waiting on a date",
};

const cite = (section) => `§${section}, ${STATUTE_YEAR}`;
const PASSED_INSURER = " This date has passed. If you haven't heard back, ask your insurer in writing.";
const PASSED_YOU = " This date has passed. Talk to your insurer or a licensed professional about your options.";
const withPassedYou = (row) => (row.status === "passed" ? { ...row, text: row.text + PASSED_YOU } : row);

/**
 * Build the claim clock.
 * @param {object} input
 * @param {string} input.dateOfLoss       landfall date or NOAA-verified date (YYYY-MM-DD)
 * @param {string} [input.dateReported]   date the homeowner reported the claim to the insurer
 * @param {string} [input.proofOfLossDate] date the insurer got the proof-of-loss
 * @param {string} [input.estimateDate]   date the insurer's adjuster wrote the estimate
 * @param {string} input.today            YYYY-MM-DD
 * @param {object} [input.fema]           { state: "open"|..., lastIAFilingDate, scope, countyName }
 * @returns {{ok:true, header:string, items:object[], disclaimer:string} |
 *           {ok:false, error:string, field:"dateOfLoss"|"today"|"dateReported"|"proofOfLossDate"|"estimateDate", disclaimer:string}}
 *   On error, `field` names the input that failed so the page can point aria-describedby at it.
 */
export function computeDeadlines(input) {
  const fail = (field, error) => ({ ok: false, error, field, disclaimer: DISCLAIMER });
  const loss = parseDate(input?.dateOfLoss);
  const today = parseDate(input?.today);
  if (!loss) return fail("dateOfLoss", "Add the landfall date (date of loss) to start your claim clock.");
  if (!today) return fail("today", "Today's date is missing.");
  if (loss > today) return fail("dateOfLoss", "The date of loss can't be after today.");

  const reported = parseDate(input.dateReported);
  const proof = parseDate(input.proofOfLossDate);
  const estimate = parseDate(input.estimateDate);
  if (reported && reported > today) return fail("dateReported", "The date you reported can't be after today. Check it and try again.");
  if (reported && reported < loss) return fail("dateReported", "The date you reported is before the date of loss. Check both dates.");
  for (const [field, d] of [["proofOfLossDate", proof], ["estimateDate", estimate]]) {
    if (d && d > today) return fail(field, "This date can't be after today.");
    if (d && d < loss) return fail(field, "This date is before the date of loss. Check both dates.");
  }

  const items = [];
  const dated = (base) => {
    const status = statusFor(base.due, today);
    return { ...base, due: isoDate(base.due), dateLine: `By ${formatDate(base.due)}`, status, daysLeft: daysBetween(today, base.due) };
  };
  const waiting = (base, dateLine = "Waiting on a date") => ({ ...base, due: null, dateLine, status: "waiting", daysLeft: null });

  // 1. Report your claim (homeowner)
  const noticeDue = addMonths(loss, 12);
  {
    const base = { key: "notice", title: "Report your claim", whose: "you", statute: cite("627.70132(2)"), due: noticeDue,
      text: "You must report a storm claim to your insurer within 1 year of the date of loss." };
    const row = dated(base);
    if (reported && reported <= noticeDue) {
      row.status = "done";
      row.text += ` You reported on ${formatDate(reported)}.`;
    }
    items.push(withPassedYou(row));
  }

  // 2. Reopen a claim (homeowner)
  items.push(withPassedYou(dated({ key: "reopen", title: "Reopen a claim", whose: "you", statute: cite("627.70132(2)"), due: addMonths(loss, 12),
    text: "If you need to reopen a closed claim, report it within 1 year of the date of loss." })));

  // 3. Supplemental claim (homeowner)
  items.push(withPassedYou(dated({ key: "supplemental", title: "Supplemental claim", whose: "you", statute: cite("627.70132(2)"), due: addMonths(loss, 18),
    text: "If you find more damage from this storm, report a supplemental claim within 18 months of the date of loss." })));

  // 4. Insurer acknowledges (insurer)
  {
    const base = { key: "ack", title: "Your insurer must answer", whose: "insurer", statute: cite("627.70131(1)(a)"),
      text: "Your insurer must acknowledge your claim within 7 days of getting it." };
    if (reported) {
      const row = dated({ ...base, due: addDays(reported, 7) });
      if (row.status === "passed") row.text += PASSED_INSURER;
      items.push(row);
    } else items.push(waiting({ ...base, text: base.text + " Add the date you reported your claim to see the deadline.", action: "dateReported" }));
  }

  // 5. Insurer starts investigating (insurer)
  {
    const base = { key: "investigate", title: "Insurer starts investigating", whose: "insurer", statute: cite("627.70131(3)(a)") };
    if (proof) {
      const row = dated({ ...base, due: addDays(proof, 7), text: "Your insurer must begin investigating within 7 days of getting your proof-of-loss." });
      if (row.status === "passed") row.text += PASSED_INSURER;
      items.push(row);
    } else items.push(waiting({ ...base, action: "proofOfLossDate",
      text: "Your insurer must begin investigating within 7 days of getting your proof-of-loss. Add that date to see the deadline." }));
  }

  // 6. Insurer inspects your home (insurer)
  {
    const base = { key: "inspect", title: "Insurer inspects your home", whose: "insurer", statute: cite("627.70131(3)(b)") };
    if (proof) {
      const row = dated({ ...base, due: addDays(proof, 30), text: "Your insurer must do a physical inspection within 30 days of getting your proof-of-loss." });
      if (row.status === "passed") row.text += PASSED_INSURER;
      items.push(row);
    } else items.push(waiting({ ...base, action: "proofOfLossDate",
      text: "Your insurer must do a physical inspection within 30 days of getting your proof-of-loss. Add that date to see the deadline." }));
  }

  // 7. Insurer sends you its estimate (insurer) — §627.70131(3)(e), added by decision D11
  {
    const base = { key: "estimate", title: "Insurer sends you its estimate", whose: "insurer", statute: cite("627.70131(3)(e)") };
    if (estimate) {
      const row = dated({ ...base, due: addDays(estimate, 7), text: "Your insurer must send you a copy of its detailed estimate within 7 days after its adjuster writes it." });
      if (row.status === "passed") row.text += PASSED_INSURER;
      items.push(row);
    } else items.push(waiting({ ...base, action: "estimateDate",
      text: "Your insurer must send you a copy of its detailed estimate within 7 days after its adjuster writes it. Add that date to see the deadline." }));
  }

  // 8. Insurer pays or denies (insurer)
  {
    const base = { key: "payDeny", title: "Insurer pays or denies", whose: "insurer", statute: cite("627.70131(7)(a)"),
      text: "Your insurer must pay or deny your claim, in writing, within 60 days of your notice." };
    if (reported) {
      const row = dated({ ...base, due: addDays(reported, 60) });
      if (row.status === "passed") row.text += PASSED_INSURER;
      items.push(row);
    } else items.push(waiting({ ...base, text: base.text + " Add the date you reported your claim to see the deadline.", action: "dateReported" }));
  }

  // 9. FEMA help (homeowner) — from OpenFEMA, not a statute
  items.push(femaRow(input.fema, today));

  return {
    ok: true,
    header: `Date of loss: ${formatDate(loss)}. For storms, the date of loss is the landfall date or the date NOAA verifies the event. ${cite("627.70132(3)")}.`,
    items,
    disclaimer: DISCLAIMER,
  };
}

/** OpenFEMA titles arrive in capitals ("HURRICANE MILTON"); show them as "Hurricane Milton". */
function niceTitle(title) {
  const t = typeof title === "string" ? title.trim() : "";
  if (!t || t !== t.toUpperCase()) return t;
  return t.toLowerCase().replace(/(^|[\s(/-])([a-z])/g, (_, sep, c) => sep + c.toUpperCase());
}

/** " for Hurricane Milton (DR-4834-FL)", " for Hurricane Milton", " (DR-4834-FL)" or "". */
function disasterName(fema) {
  const title = niceTitle(fema.title);
  const decl = typeof fema.declaration === "string" ? fema.declaration.trim() : "";
  return `${title ? ` for ${title}` : ""}${decl ? ` (${decl})` : ""}`;
}

/**
 * FEMA row. `fema` is one of:
 *   null/undefined                       no county picked
 *   {state:"open", scope, lastIAFilingDate, countyName, title, declaration}
 *   {state:"closed", scope, lastIAFilingDate, countyName, title, declaration}
 *   {state:"no-individual-help", countyName, scope}
 *   {state:"none", countyName}
 *   {state:"unreachable"}               never says "not declared" (D13)
 */
function femaRow(fema, today) {
  const base = { key: "fema", title: "FEMA help", whose: "you", statute: `${FEMA_SOURCE}. ${FEMA_NOT_ENDORSED}` };
  const wait = (dateLine, chip, text) => ({ ...base, due: null, dateLine, status: "waiting", chip, daysLeft: null, text });
  const state = fema?.state;

  if (state === "open") {
    const where = fema.scope === "statewide" ? "statewide in Florida" : "for your county";
    const text = `FEMA help is open ${where}${disasterName(fema)}. Apply at disasterassistance.gov.`;
    const last = parseDate(fema.lastIAFilingDate);
    if (!last) return wait("Last day not set by FEMA yet", "Not set yet", text);
    const status = statusFor(last, today);
    return { ...base, due: isoDate(last), dateLine: `Apply by ${formatDate(last)}`, status, daysLeft: daysBetween(today, last), text };
  }
  if (state === "closed") {
    const last = parseDate(fema.lastIAFilingDate);
    const check = " Check the FEMA disaster page in case the date was extended.";
    if (!last) return { ...base, due: null, dateLine: "Last day has passed", status: "passed", daysLeft: null,
      text: `The last day to apply for FEMA individual help in your county has passed.${check}` };
    return { ...base, due: isoDate(last), dateLine: `Last day was ${formatDate(last)}`, status: "passed", daysLeft: daysBetween(today, last),
      text: `The last day to apply for FEMA individual help in your county was ${formatDate(last)}.${check}` };
  }
  if (state === "no-individual-help") return wait("Waiting on a date", "Not added yet",
    "FEMA hasn't added individual help for your county yet. Check the Home screen for updates.");
  if (state === "none") return wait("Waiting on a date", "No declaration yet",
    "No FEMA declaration for your county yet. Declarations can come later, so check back.");
  if (state === "unreachable") return wait("Couldn't reach FEMA", "Couldn't check",
    "Couldn't reach FEMA. That doesn't mean help isn't open.");
  return wait("Depends on your county", "Not known yet",
    "Whether FEMA help is open, and the last day to apply, depends on your county's disaster declaration. Pick your county to check.");
}
