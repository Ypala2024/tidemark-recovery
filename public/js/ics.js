// Builds an iCalendar (.ics) file from claim-clock items. Pure, no DOM.
// One all-day event per dated deadline that is not done or passed.

const esc = (s) => String(s).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

// RFC 5545: lines longer than 75 octets are folded with CRLF + space.
function fold(line) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out = [];
  let cur = "";
  let curLen = 0;
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length;
    if (curLen + len > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      curLen = 0;
    }
    cur += ch;
    curLen += len;
  }
  out.push(cur);
  return out.join("\r\n ");
}

const compact = (iso) => iso.replace(/-/g, "");

function nextDay(iso) {
  const d = new Date(iso + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * @param {object[]} items  claim-clock items from computeDeadlines()
 * @param {object} opts { now: Date, disclaimer: string }
 * @returns {string} .ics text (CRLF line endings)
 */
export function buildIcs(items, { now = new Date(), disclaimer = "" } = {}) {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Tidemark Recovery//Claim clock//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  for (const it of items) {
    if (!it.due || it.status === "done" || it.status === "passed") continue;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${it.key}-${compact(it.due)}@tidemark-recovery`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(it.due)}`,
      `DTEND;VALUE=DATE:${compact(nextDay(it.due))}`,
      `SUMMARY:${esc(it.title + " (" + it.dateLine + ")")}`,
      `DESCRIPTION:${esc(`${it.text}\n${it.statute}\n${disclaimer}`)}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${esc(it.title)}`,
      "TRIGGER:-P7D",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}

/** Number of events buildIcs() would include. */
export function icsEventCount(items) {
  return items.filter((it) => it.due && it.status !== "done" && it.status !== "passed").length;
}
