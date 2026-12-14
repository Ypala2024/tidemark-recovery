import test from "node:test";
import assert from "node:assert/strict";
import { computeDeadlines, DISCLAIMER } from "../../public/js/deadlines.js";
import { buildIcs, icsEventCount } from "../../public/js/ics.js";

const r = computeDeadlines({ dateOfLoss: "2026-10-09", dateReported: "2026-10-12", today: "2026-12-14" });

test("ics has one all-day event per future dated deadline, none for done/passed/waiting", () => {
  const ics = buildIcs(r.items, { now: new Date("2026-12-14T12:00:00Z"), disclaimer: DISCLAIMER });
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  const events = ics.match(/BEGIN:VEVENT/g) || [];
  assert.equal(events.length, 2); // reopen 9 Oct 2027, supplemental 9 Apr 2028
  assert.equal(icsEventCount(r.items), 2);
  assert.match(ics, /DTSTART;VALUE=DATE:20271009/);
  assert.match(ics, /DTSTART;VALUE=DATE:20280409/);
  assert.match(ics, /DTEND;VALUE=DATE:20280410/);
  assert.doesNotMatch(ics, /20261019/); // passed ack not exported
  assert.match(ics, /TRIGGER:-P7D/);
});

test("ics escapes commas/semicolons and folds long lines to 75 octets", () => {
  const ics = buildIcs(r.items, { now: new Date("2026-12-14T12:00:00Z"), disclaimer: DISCLAIMER });
  for (const line of ics.split("\r\n")) assert.ok(new TextEncoder().encode(line).length <= 75, line);
  const unfolded = ics.replace(/\r\n /g, "");
  assert.match(unfolded, /General information\\, not legal advice/);
  assert.match(unfolded, /§627\.70132\(2\)\\, 2025 Florida Statutes/);
});
