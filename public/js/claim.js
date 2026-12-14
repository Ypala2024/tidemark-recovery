// Claim clock screen: dates in → every deadline with status chip, statute, wording, disclaimer, .ics.
import { computeDeadlines, localToday, STATUS_LABELS, DISCLAIMER, parseDate } from "./deadlines.js";
import { buildIcs, icsEventCount } from "./ics.js";
import { loadClaimDates, saveClaimDates, clearClaimDates } from "./claim-store.js";
import { savedCounty } from "./counties.js";
import { h, clear, chip, countUp, daysLeftLabel } from "./ui.js";

const $ = (id) => document.getElementById(id);
const form = $("claim-form");
const FIELDS = ["dateOfLoss", "dateReported", "proofOfLossDate", "estimateDate"];
let fema = null;
let last = null;

const today = localToday();
for (const f of FIELDS) $(f).max = addYears(today, 3);
const saved = loadClaimDates();
for (const f of FIELDS) if (saved[f]) $(f).value = saved[f];
if (saved.dateOfLoss) render(false);
loadFemaForCounty();

form.addEventListener("submit", (e) => {
  e.preventDefault();
  render(true);
});
for (const f of FIELDS) $(f).addEventListener("change", () => { if ($("dateOfLoss").value) render(false); });

$("clear-dates").addEventListener("click", () => {
  for (const f of FIELDS) $(f).value = "";
  clearClaimDates();
  $("clock").hidden = true;
  $("form-error").hidden = true;
  $("dateOfLoss").focus();
});

$("ics-btn").addEventListener("click", () => {
  if (!last) return;
  const ics = buildIcs(last.items, { disclaimer: DISCLAIMER });
  const url = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  const a = h("a", { href: url, download: "tidemark-claim-deadlines.ics" });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  $("ics-note").textContent = `Downloaded ${icsEventCount(last.items)} deadline${icsEventCount(last.items) === 1 ? "" : "s"}. Open the file to add them to your calendar, with a reminder 7 days before each.`;
});
$("print-clock").addEventListener("click", () => window.print());

function values() {
  const v = {};
  for (const f of FIELDS) v[f] = $(f).value || "";
  return v;
}

function render(fromSubmit) {
  const v = values();
  const err = $("form-error");
  err.hidden = true;
  for (const f of FIELDS) $(f).removeAttribute("aria-invalid");
  if (!v.dateOfLoss) {
    showError("Add the landfall date (date of loss) to start your claim clock.", "dateOfLoss");
    return;
  }
  for (const f of FIELDS) {
    if (v[f] && !parseDate(v[f])) { showError("One of the dates isn't a real date. Check it and try again.", f); return; }
  }
  const r = computeDeadlines({ ...v, today, fema });
  if (!r.ok) {
    showError(r.error, v.dateReported ? "dateReported" : "dateOfLoss");
    return;
  }
  saveClaimDates(v);
  last = r;
  $("clock-header").textContent = r.header;
  const list = clear($("clock-list"));
  for (const it of r.items) list.append(deadlineCard(it));
  $("ics-btn").disabled = icsEventCount(r.items) === 0;
  $("clock").hidden = false;
  if (fromSubmit) $("deadlines-h").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
}

function showError(msg, field) {
  const err = $("form-error");
  err.textContent = msg;
  err.hidden = false;
  if (field) { $(field).setAttribute("aria-invalid", "true"); $(field).focus(); }
}

function deadlineCard(it) {
  const label = it.chip || STATUS_LABELS[it.status];
  const days = h("span", { class: "days-left" });
  const card = h("article", { class: `deadline glass${it.status === "soon" ? " is-soon" : ""}`, "data-key": it.key, "data-status": it.status },
    h("div", { class: "card-head" }, h("h3", {}, it.title), chip(it.status, label)),
    h("p", { class: "whose" }, it.whose === "insurer" ? "Your insurer's deadline" : "Your deadline"),
    h("p", { class: "when" }, it.dateLine),
    it.daysLeft !== null && it.status !== "done" ? h("p", {}, days) : null,
    h("p", {}, it.text),
    h("p", { class: "statute" }, it.statute));
  if (it.daysLeft !== null && it.status !== "done") {
    if (it.daysLeft > 1) countUp(days, it.daysLeft, " days left"); else days.textContent = daysLeftLabel(it.daysLeft);
  }
  if (it.status === "waiting" && it.action) {
    const text = { dateReported: "Add the date you reported your claim", proofOfLossDate: "Add the date your insurer got your proof-of-loss", estimateDate: "Add the date the adjuster wrote the estimate" }[it.action];
    card.append(h("button", { class: "btn no-print", type: "button", onclick: () => { $(it.action).focus(); $(it.action).scrollIntoView({ block: "center" }); } }, text));
  }
  if (it.key === "fema" && !fema) card.append(h("a", { class: "btn no-print", href: "/" }, "Pick your county"));
  return card;
}

async function loadFemaForCounty() {
  const c = savedCounty();
  if (!c) return;
  try {
    const res = await fetch(`/api/fema?fips=${c.fips}`, { headers: { accept: "application/json" } });
    if (!res.ok) return;
    const data = await res.json();
    if (data.state === "open" && data.headline) {
      fema = { state: "open", scope: data.headline.scope, lastIAFilingDate: data.headline.lastIAFilingDate, countyName: c.name };
      if (last) render(false);
    }
  } catch {
    /* FEMA row stays "depends on your county" */
  }
}

function addYears(iso, n) {
  return `${Number(iso.slice(0, 4)) + n}${iso.slice(4)}`;
}
