import test from "node:test";
import assert from "node:assert/strict";
const addMonths = (d, m) => { const r = new Date(d); const day = r.getUTCDate(); r.setUTCDate(1); r.setUTCMonth(r.getUTCMonth() + m); const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate(); r.setUTCDate(Math.min(day, last)); return r; };
test("1 year after Aug 31 lands on Aug 31", () => assert.equal(addMonths("2026-08-31T00:00:00Z", 12).toISOString().slice(0,10), "2027-08-31"));
test("18 months after Aug 31 clamps to Feb 29 (2028 is a leap year)", () => assert.equal(addMonths("2026-08-31T00:00:00Z", 18).toISOString().slice(0,10), "2028-02-29"));
