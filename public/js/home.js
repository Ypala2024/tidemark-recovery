// Home: county picker → FEMA help + weather alerts, plus claim-clock and damage-log teasers.
import { COUNTIES, savedCounty, saveCounty, countyByFips } from "./counties.js";
import { formatDate, daysBetween, localToday, computeDeadlines } from "./deadlines.js";
import { loadClaimDates } from "./claim-store.js";
import { loadLog, totals, formatMoney } from "./damage-store.js";
import { h, clear, chip, countUp, timeLabel, dateTimeLabel, daysLeftLabel } from "./ui.js";

const $ = (id) => document.getElementById(id);
const select = $("county");
let femaSeq = 0;
let alertSeq = 0;

for (const c of COUNTIES) select.append(h("option", { value: c.fips }, `${c.name} County`));
const saved = savedCounty();
if (saved) select.value = saved.fips;

select.addEventListener("change", () => {
  const c = countyByFips(select.value);
  if (!c) {
    // Back to the placeholder: stop any in-flight loads and clear both cards.
    femaSeq++; alertSeq++;
    clear($("fema-chip")); clear($("alerts-chip"));
    clear($("fema-body")).append(h("p", { class: "muted" }, "Pick your county to see if FEMA individual help is open."));
    clear($("alerts-body")).append(h("p", { class: "muted" }, "Pick your county to see active weather alerts."));
    $("county-note").textContent = "We remember your county on this phone only.";
    return;
  }
  saveCounty(c.fips);
  $("county-note").textContent = `Saved: ${c.name} County. We remember it on this phone only.`;
  loadCounty(c);
});

// Back online: reload the county so stale or "couldn't reach" cards refresh by themselves.
window.addEventListener("online", () => {
  const c = countyByFips(select.value);
  if (c) loadCounty(c);
});

if (saved) loadCounty(saved);
renderClockTeaser();
renderLogTeaser();

function loadCounty(c) {
  loadFema(c);
  loadAlerts(c);
}

// ---------- shared fetch with "last good copy" fallback ----------
const cacheKey = (kind, fips) => `tidemark.cache.${kind}.${fips}`;
function remember(kind, fips, data) {
  try { localStorage.setItem(cacheKey(kind, fips), JSON.stringify(data)); } catch { /* storage full: ignore */ }
}
function recall(kind, fips) {
  try { return JSON.parse(localStorage.getItem(cacheKey(kind, fips)) || "null"); } catch { return null; }
}
async function getJson(url) {
  const res = await fetch(url, { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(String(res.status));
  return { data: await res.json(), fromCache: res.headers.get("x-tidemark-from-cache") === "1" };
}

function skeleton(el) {
  clear(el).append(h("span", { class: "skeleton w60" }), h("span", { class: "skeleton w80" }), h("span", { class: "skeleton w40" }));
}

// ---------- FEMA ----------
async function loadFema(c) {
  const body = $("fema-body");
  const chipEl = $("fema-chip");
  const seq = ++femaSeq;
  clear(chipEl);
  skeleton(body);
  body.setAttribute("aria-busy", "true");
  try {
    const { data, fromCache } = await getJson(`/api/fema?fips=${c.fips}`);
    if (seq !== femaSeq) return;
    if (!fromCache) remember("fema", c.fips, data);
    renderFema(c, data, fromCache ? `You're offline. Showing what we saved at ${timeLabel(data.fetchedAt)}.` : null);
  } catch {
    if (seq !== femaSeq) return;
    const old = recall("fema", c.fips);
    if (old) renderFema(c, old, `Couldn't reach FEMA. Showing what we saved at ${dateTimeLabel(old.fetchedAt)}.`);
    else renderFemaError(c);
  } finally {
    body.removeAttribute("aria-busy");
  }
}

function renderFemaError(c) {
  const body = clear($("fema-body"));
  clear($("fema-chip")).append(chip("unknown", "Unknown"));
  body.append(
    h("p", { class: "status-line" }, "Couldn't reach FEMA."),
    h("p", { class: "muted" }, "That doesn't mean help isn't open. Try again in a minute, or check DisasterAssistance.gov."),
    h("div", { class: "row" },
      h("button", { class: "btn primary", type: "button", onclick: () => loadFema(c) }, "Try again"),
      h("a", { class: "btn", href: "https://www.disasterassistance.gov", rel: "noopener" }, "DisasterAssistance.gov")),
  );
}

function renderFema(c, data, staleNote) {
  const body = clear($("fema-body"));
  const chipEl = clear($("fema-chip"));
  if (staleNote) body.append(h("p", { class: "notice" }, staleNote));
  const d = data.headline;
  const today = localToday();
  const title = d ? `${titleCase(d.title)} · ${d.femaDeclarationString}` : "";
  const links = (primary) => h("div", { class: "row" },
    primary ? h("a", { class: "btn primary", href: data.applyUrl || "https://www.disasterassistance.gov", rel: "noopener" }, "Apply at DisasterAssistance.gov") : null,
    d ? h("a", { class: "btn", href: d.femaUrl, rel: "noopener" }, "FEMA disaster page") : null);

  if (data.state === "open") {
    chipEl.append(chip("open", "Open"));
    body.append(h("p", { class: "status-line" }, d.scope === "statewide" ? "Statewide help is open." : `Individual help is open for ${c.name} County.`));
    if (d.scope === "statewide") body.append(h("p", { class: "small" }, `FEMA hasn't listed ${c.name} County on its own for this disaster, but the statewide declaration includes individual help.`));
    body.append(h("p", { class: "muted" }, title));
    if (d.lastIAFilingDate) {
      const left = daysBetween(today, d.lastIAFilingDate);
      const n = h("span", {}, "");
      body.append(h("p", { class: "big-date" }, `Apply by ${formatDate(d.lastIAFilingDate)}`),
        h("p", { class: "days-left" }, n));
      if (left > 1) countUp(n, left, " days left"); else n.textContent = daysLeftLabel(left);
    } else {
      body.append(h("p", { class: "big-date" }, "Last day not set by FEMA yet"));
    }
    body.append(links(true));
  } else if (data.state === "closed") {
    chipEl.append(chip("closed", "Closed"));
    body.append(h("p", { class: "status-line" }, "The last day to apply has passed."),
      h("p", { class: "muted" }, title),
      h("p", {}, `The last day to apply for individual help was ${formatDate(d.lastIAFilingDate)}. Check the FEMA disaster page in case the date was extended.`),
      links(false));
  } else if (data.state === "no-individual-help") {
    chipEl.append(chip("info", "No individual help"));
    const msg = d.scope === "statewide"
      ? "There is a statewide declaration, but it doesn't include individual help so far. Check back."
      : `FEMA's declaration for ${c.name} County doesn't include individual help so far. Counties are sometimes added later, so check back.`;
    body.append(h("p", { class: "status-line" }, "Declared, but no individual help for this county yet."),
      h("p", { class: "muted" }, title),
      h("p", { class: "small" }, msg),
      d.publicAssistance ? h("p", { class: "small" }, "Public assistance goes to local governments, not households.") : null,
      links(false));
  } else {
    chipEl.append(chip("unknown", "Not declared"));
    body.append(h("p", { class: "status-line" }, `Not declared for ${c.name} County yet.`),
      h("p", { class: "small" }, "FEMA has no disaster declaration for your county in the last 2 years. After a storm, declarations can come later, so check back."));
  }

  const others = (data.declarations || []).filter((x) => !d || x.femaDeclarationString !== d.femaDeclarationString);
  if (others.length) {
    const list = h("ul", { class: "plain" });
    for (const o of others) {
      list.append(h("li", { class: "small" },
        h("a", { href: o.femaUrl, rel: "noopener" }, `${titleCase(o.title)} · ${o.femaDeclarationString}`),
        ` (${o.scope === "statewide" ? "statewide, " : ""}${o.individualHelp ? (o.open ? "individual help open" : "individual help closed") : "no individual help"})`));
    }
    body.append(h("details", {}, h("summary", { class: "small" }, `${others.length} other declaration${others.length > 1 ? "s" : ""} in the last 2 years`), list));
  }
  if (!staleNote && data.fetchedAt) body.append(h("p", { class: "small" }, `Updated ${timeLabel(data.fetchedAt)}.`));
}

function titleCase(s) {
  if (!s) return "";
  if (s !== s.toUpperCase()) return s;
  return s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase()).replace(/\bAnd\b/g, "and").replace(/\bOf\b/g, "of");
}

// ---------- NWS alerts ----------
async function loadAlerts(c) {
  const body = $("alerts-body");
  const chipEl = $("alerts-chip");
  const seq = ++alertSeq;
  clear(chipEl);
  skeleton(body);
  body.setAttribute("aria-busy", "true");
  try {
    const { data, fromCache } = await getJson(`/api/alerts?fips=${c.fips}`);
    if (seq !== alertSeq) return;
    if (!fromCache) remember("alerts", c.fips, data);
    renderAlerts(c, data, fromCache ? `You're offline. Showing what we saved at ${timeLabel(data.fetchedAt)}.` : null);
  } catch {
    if (seq !== alertSeq) return;
    const old = recall("alerts", c.fips);
    if (old) renderAlerts(c, old, `Couldn't reach the National Weather Service. Showing what we saved at ${dateTimeLabel(old.fetchedAt)}.`);
    else {
      clear(chipEl).append(chip("unknown", "Unknown"));
      clear(body).append(
        h("p", { class: "status-line" }, "Couldn't reach the National Weather Service."),
        h("p", { class: "muted" }, "Check weather.gov or local radio for warnings."),
        h("button", { class: "btn primary", type: "button", onclick: () => loadAlerts(c) }, "Try again"));
    }
  } finally {
    body.removeAttribute("aria-busy");
  }
}

function renderAlerts(c, data, staleNote) {
  const body = clear($("alerts-body"));
  const chipEl = clear($("alerts-chip"));
  if (staleNote) body.append(h("p", { class: "notice" }, staleNote));
  // Hide anything that has expired since it was fetched (cached copies too).
  const now = Date.now();
  const alerts = (data.alerts || []).filter((a) => !a.ends || Date.parse(a.ends) >= now);
  if (!alerts.length) {
    chipEl.append(chip("open", "All clear"));
    body.append(h("p", {}, `No active alerts for ${c.name} right now. That's good news.`));
  } else {
    chipEl.append(chip(alerts.some((a) => a.severity === "Extreme" || a.severity === "Severe") ? "passed" : "soon", `${alerts.length} active`));
    for (const a of alerts) {
      body.append(h("div", { class: "alert-item" },
        h("div", { class: "row" }, chip(`sev-${a.severity}`, a.severity), a.urgency ? h("span", { class: "small" }, a.urgency) : null),
        h("h3", {}, a.event),
        a.headline ? h("p", { class: "small" }, a.headline) : null,
        a.ends ? h("p", { class: "small" }, `Until ${dateTimeLabel(a.ends)}`) : null,
        a.instruction ? h("details", {}, h("summary", {}, "What to do"), h("p", { class: "small" }, a.instruction)) : null));
    }
  }
  if (!staleNote && data.fetchedAt) body.append(h("p", { class: "small" }, `Updated ${timeLabel(data.fetchedAt)}.`));
}

// ---------- teasers ----------
function renderClockTeaser() {
  const dates = loadClaimDates();
  if (!dates.dateOfLoss) return;
  const r = computeDeadlines({ ...dates, today: localToday() });
  if (!r.ok) return;
  const next = r.items.filter((i) => i.due && (i.status === "soon" || i.status === "upcoming")).sort((a, b) => a.due.localeCompare(b.due))[0];
  const el = clear($("clock-teaser"));
  if (next) {
    el.append(h("p", {}, h("strong", {}, `Next: ${next.title}`), ` · ${next.dateLine} (${daysLeftLabel(next.daysLeft)})`),
      h("p", { class: "small" }, next.statute));
  } else {
    el.append(h("p", {}, "No upcoming dated deadlines. Open your claim clock for the details."));
  }
}

function renderLogTeaser() {
  const t = totals(loadLog());
  if (!t.items) return;
  clear($("log-teaser")).append(h("p", {}, h("strong", {}, formatMoney(t.cents)), ` logged across ${t.items} item${t.items > 1 ? "s" : ""} in ${t.rooms} room${t.rooms > 1 ? "s" : ""}.`));
}
