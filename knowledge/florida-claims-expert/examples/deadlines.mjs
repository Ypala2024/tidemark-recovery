// Computes the claim clock for a storm with landfall 2026-10-09 reported 2026-10-12.
const addMonths = (d, m) => { const r = new Date(d); const day = r.getUTCDate(); r.setUTCDate(1); r.setUTCMonth(r.getUTCMonth() + m); const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate(); r.setUTCDate(Math.min(day, last)); return r; };
const addDays = (d, n) => new Date(new Date(d).getTime() + n * 864e5);
const loss = new Date("2026-10-09T00:00:00Z"), reported = new Date("2026-10-12T00:00:00Z");
const f = d => d.toISOString().slice(0, 10);
console.log("Report claim by     ", f(addMonths(loss, 12)), "(§627.70132(2))");
console.log("Supplemental by     ", f(addMonths(loss, 18)), "(§627.70132(2))");
console.log("Insurer acknowledges", f(addDays(reported, 7)), "(§627.70131(1)(a))");
console.log("Insurer pays/denies ", f(addDays(reported, 60)), "(§627.70131(7)(a))");
