// Claim clock screen: dates in → every deadline with status chip, statute, wording, disclaimer, .ics.
import { computeDeadlines, localToday, STATUS_LABELS, DISCLAIMER, parseDate } from "./deadlines.js";
import { buildIcs, icsEventCount } from "./ics.js";
import { loadClaimDates, saveClaimDates, clearClaimDates } from "./claim-store.js";
import { savedCounty } from "./counties.js";
import { h, clear, chip, countUp, daysLeftLabel, toast, CHECK_SVG } from "./ui.js";

const $ = (id) => document.getElementById(id);
const form = $("claim-form");
const FIELDS = ["dateOfLoss", "dateReported", "proofOfLossDate", "estimateDate"];
let fema = null; // null = no county saved; otherwise the FEMA summary for that county
let last = null;

const today = localToday();
// Dates in this form are things that already happened: from 2010 (oldest storm this app
// can help with) up to today, never in the future.
const MIN_DATE = "2010-01-01";
for (const f of FIELDS) { $(f).min = MIN_DATE; $(f).max = today; }
const saved = loadClaimDates();
for (const f of FIELDS) if (saved[f]) $(f).value = saved[f];
init();

async function init() {
  // Wait for FEMA (max a few seconds) so the FEMA row never flashes the wrong text.
  await loadFemaForCounty();
  if (saved.dateOfLoss) render(false);
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  render(true);
});
// Chrome fires "change" while a year is half-typed (e.g. 0002). Only re-check once every
// filled date has a real 4-digit year, so typing is never interrupted.
const yearsComplete = () => FIELDS.every((f) => !$(f).value || Number($(f).value.slice(0, 4)) >= 2010);
for (const f of FIELDS) $(f).addEventListener("change", () => { if ($("dateOfLoss").value && yearsComplete()) render(false); });

$("clear-dates").addEventListener("click", () => {
  const before = values();
  if (!FIELDS.some((f) => before[f])) return;
  for (const f of FIELDS) $(f).value = "";
  clearClaimDates();
  last = null;
  $("clock").hidden = true;
  hideError();
  $("dateOfLoss").focus();
  toast("Dates cleared.", () => {
    for (const f of FIELDS) $(f).value = before[f];
    if (before.dateOfLoss) render(false);
  });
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
  const n = icsEventCount(last.items);
  const note = clear($("ics-note"));
  note.append(h("span", { class: "pop" }, CHECK_SVG()),
    ` Downloaded ${n} deadline${n === 1 ? "" : "s"}. Open the file to add them to your calendar, with a reminder 7 days before each.`);
});
$("print-clock").addEventListener("click", () => window.print());

function values() {
  const v = {};
  for (const f of FIELDS) v[f] = $(f).value || "";
  return v;
}

function render(fromSubmit) {
  const v = values();
  const focus = fromSubmit;
  hideError();
  if (!v.dateOfLoss) {
    showError("Add the landfall date (date of loss) to start your claim clock.", "dateOfLoss", focus);
    return;
  }
  for (const f of FIELDS) {
    if (v[f] && !parseDate(v[f])) { showError("One of the dates isn't a real date. Check it and try again.", f, focus); return; }
    if (v[f] && v[f] < MIN_DATE) { showError("Use a date from 2010 to today.", f, focus); return; }
  }
  const r = computeDeadlines({ ...v, today, fema });
  if (!r.ok) {
    showError(r.error, FIELDS.includes(r.field) ? r.field : v.dateReported ? "dateReported" : "dateOfLoss", focus);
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

function hideError() {
  $("form-error").hidden = true;
  for (const f of FIELDS) {
    $(f).removeAttribute("aria-invalid");
    $(f).setAttribute("aria-describedby", `hint-${f}`);
  }
}

function showError(msg, field, focus = true) {
  const err = $("form-error");
  err.textContent = msg;
  err.hidden = false;
  last = null;
  $("clock").hidden = true; // never leave stale deadlines under an error
  if (field) {
    $(field).setAttribute("aria-invalid", "true");
    $(field).setAttribute("aria-describedby", `hint-${field} form-error`);
    if (focus) $(field).focus();
  }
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
  if (it.key === "fema" && !savedCounty()) card.append(h("a", { class: "btn no-print", href: "/" }, "Pick your county"));
  if (it.key === "fema" && fema?.state === "open") card.append(h("a", { class: "btn no-print", href: "https://www.disasterassistance.gov", rel: "noopener" }, "Apply at DisasterAssistance.gov"));
  return card;
}

async function loadFemaForCounty() {
  const c = savedCounty();
  if (!c) { fema = null; return; }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), 6000);
  try {
    const res = await fetch(`/api/fema?fips=${c.fips}`, { headers: { accept: "application/json" }, signal: ctl.signal });
    if (!res.ok) { fema = { state: "unreachable" }; return; }
    const data = await res.json();
    if (!["open", "closed", "no-individual-help", "none"].includes(data.state)) { fema = { state: "unreachable" }; return; }
    const d = data.headline || null;
    fema = {
      state: data.state,
      scope: d?.scope,
      lastIAFilingDate: d?.lastIAFilingDate || null,
      countyName: c.name,
      title: d?.title,
      declaration: d?.femaDeclarationString,
    };
  } catch {
    fema = { state: "unreachable" };
  } finally {
    clearTimeout(timer);
  }
}
