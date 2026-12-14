// Claim-clock dates, saved on this device only (localStorage).
export const CLAIM_KEY = "tidemark.claim.v1";
const FIELDS = ["dateOfLoss", "dateReported", "proofOfLossDate", "estimateDate"];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function loadClaimDates(storage = globalThis.localStorage) {
  try {
    const raw = JSON.parse(storage.getItem(CLAIM_KEY) || "{}");
    const out = {};
    for (const f of FIELDS) if (typeof raw[f] === "string" && ISO.test(raw[f])) out[f] = raw[f];
    return out;
  } catch {
    return {};
  }
}

export function saveClaimDates(dates, storage = globalThis.localStorage) {
  const out = {};
  for (const f of FIELDS) if (typeof dates[f] === "string" && ISO.test(dates[f])) out[f] = dates[f];
  try {
    storage.setItem(CLAIM_KEY, JSON.stringify(out));
  } catch {
    /* storage full or blocked */
  }
  return out;
}

export function clearClaimDates(storage = globalThis.localStorage) {
  try { storage.removeItem(CLAIM_KEY); } catch { /* ignore */ }
}
