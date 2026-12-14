// Phone-size browser check (qa-release-gate): Chromium at 390x844 against public/ with mocked /api/*.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync } from "node:fs";
import { startServer } from "../serve.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const SHOTS = process.env.SCREENSHOT_DIR || "";
const FIXED_NOW = new Date("2026-12-14T12:00:00");
let browser, srv;
const cspErrors = [];

before(async () => {
  srv = await startServer();
  browser = await chromium.launch();
  if (SHOTS) mkdirSync(SHOTS, { recursive: true });
});
after(async () => {
  await browser?.close();
  srv?.server.close();
});

async function phone({ serviceWorkers = "allow", reducedMotion = "reduce" } = {}) {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers, reducedMotion, acceptDownloads: true });
  // The Supabase CDN isn't reachable in CI: block it so the page shows its "login not set up" path.
  await context.route("https://cdn.jsdelivr.net/**", (r) => r.abort());
  const page = await context.newPage();
  await page.clock.setFixedTime(FIXED_NOW);
  page.on("console", (m) => { if (m.type() === "error" && /Content Security Policy|Refused to/i.test(m.text())) cspErrors.push(m.text()); });
  page.on("pageerror", (e) => cspErrors.push("pageerror: " + e.message));
  return { context, page };
}

async function noHorizontalScroll(page, label) {
  const { sw, iw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
  assert.ok(sw <= iw, `${label}: scrollWidth ${sw} > innerWidth ${iw}`);
}

async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true });
}

test("home at 390x844: no horizontal scroll; county pick shows FEMA (open) + alerts; county remembered", async () => {
  const { context, page } = await phone();
  await page.goto(srv.url + "/");
  await noHorizontalScroll(page, "home empty");
  assert.equal(await page.locator("#county option").count(), 68); // 67 counties + placeholder
  await page.selectOption("#county", "127");
  const fema = page.locator("#fema-card");
  await fema.getByText("Individual help is open for Volusia County.").waitFor();
  assert.match(await fema.innerText(), /Open/);
  assert.match(await fema.innerText(), /Severe Storms and Flooding · DR-4957-FL/);
  assert.match(await fema.innerText(), /Apply by 25 Jan 2027/);
  assert.match(await fema.innerText(), /42 days left/);
  assert.equal(await fema.getByRole("link", { name: "Apply at DisasterAssistance.gov" }).getAttribute("href"), "https://www.disasterassistance.gov");
  assert.equal(await fema.getByRole("link", { name: "FEMA disaster page" }).getAttribute("href"), "https://www.fema.gov/disaster/4957");
  const alerts = page.locator("#alerts-card");
  await alerts.getByRole("heading", { name: "Flood Warning" }).waitFor();
  const text = await alerts.innerText();
  assert.ok(text.indexOf("Flood Warning") < text.indexOf("Coastal Flood Statement"), "severe first");
  assert.doesNotMatch(text, /Wind Advisory/, "expired alert dropped");
  assert.doesNotMatch(text, /Heat Advisory/, "other county filtered out");
  await noHorizontalScroll(page, "home with data");
  await shot(page, "home-volusia");
  await page.reload();
  assert.equal(await page.inputValue("#county"), "127");
  await page.locator("#fema-card").getByText("Individual help is open for Volusia County.").waitFor();
  await context.close();
});

test("statewide row: 'statewide help is open'; no declaration: 'not declared'", async () => {
  const { context, page } = await phone();
  await page.goto(srv.url + "/");
  await page.selectOption("#county", "001");
  await page.locator("#fema-card").getByText("Statewide help is open.").waitFor();
  assert.match(await page.locator("#fema-card").innerText(), /Last day not set by FEMA yet/);
  await page.selectOption("#county", "005");
  await page.locator("#fema-card").getByText("Not declared for Bay County yet.").waitFor();
  await page.locator("#alerts-card").getByText("No active alerts for Bay right now. That's good news.").waitFor();
  await context.close();
});

test("FEMA unreachable: says \"Couldn't reach FEMA\", never \"not declared\"", async () => {
  const { context, page } = await phone();
  await page.goto(srv.url + "/");
  await page.selectOption("#county", "099");
  await page.locator("#fema-card").getByText("Couldn't reach FEMA.").waitFor();
  const t = await page.locator("#fema-card").innerText();
  assert.doesNotMatch(t, /not declared/i);
  assert.match(t, /Try again/);
  await shot(page, "home-fema-error");
  await context.close();
});

test("claim clock: Celeste's scenario shows every deadline with chip, statute, wording and disclaimer; .ics downloads", async () => {
  const { context, page } = await phone();
  await page.goto(srv.url + "/claim.html");
  await page.fill("#dateOfLoss", "2026-10-09");
  await page.fill("#dateReported", "2026-10-12");
  await page.click("button[type=submit]");
  await page.locator("#clock-list article").first().waitFor();
  const cards = page.locator("#clock-list article");
  assert.equal(await cards.count(), 9);
  const card = async (key) => page.locator(`#clock-list article[data-key="${key}"]`).innerText();
  assert.match(await card("notice"), /Report your claim[\s\S]*Done[\s\S]*By 9 Oct 2027[\s\S]*You reported on 12 Oct 2026\.[\s\S]*§627\.70132\(2\), 2025 Florida Statutes/);
  assert.match(await card("reopen"), /Upcoming[\s\S]*By 9 Oct 2027[\s\S]*299 days left/);
  assert.match(await card("supplemental"), /Upcoming[\s\S]*By 9 Apr 2028/);
  assert.match(await card("ack"), /Passed[\s\S]*By 19 Oct 2026[\s\S]*ask your insurer in writing[\s\S]*§627\.70131\(1\)\(a\)/);
  assert.match(await card("investigate"), /Waiting on a date[\s\S]*§627\.70131\(3\)\(a\)/);
  assert.match(await card("inspect"), /Waiting on a date[\s\S]*§627\.70131\(3\)\(b\)/);
  assert.match(await card("estimate"), /Waiting on a date[\s\S]*§627\.70131\(3\)\(e\)/);
  assert.match(await card("payDeny"), /Passed[\s\S]*By 11 Dec 2026[\s\S]*§627\.70131\(7\)\(a\)/);
  assert.match(await card("fema"), /Depends on your county/);
  assert.match(await page.locator("#clock-header").innerText(), /Date of loss: 9 Oct 2026/);
  const disclaimers = await page.getByText("General information, not legal advice. Your policy may have other deadlines. Talk to your insurer or a licensed professional.").count();
  assert.ok(disclaimers >= 1);
  await noHorizontalScroll(page, "claim clock");
  await shot(page, "claim-clock");
  const [download] = await Promise.all([page.waitForEvent("download"), page.click("#ics-btn")]);
  assert.equal(download.suggestedFilename(), "tidemark-claim-deadlines.ics");
  const ics = readFileSync(await download.path(), "utf8");
  assert.equal((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  await page.fill("#proofOfLossDate", "2026-12-01");
  await page.dispatchEvent("#proofOfLossDate", "change");
  await page.locator('#clock-list article[data-key="inspect"]').getByText("By 31 Dec 2026").waitFor();
  await page.reload();
  assert.equal(await page.inputValue("#dateOfLoss"), "2026-10-09");
  await context.close();
});

test("damage log: add room + item, totals, survives reload, print view hides chrome", async () => {
  const { context, page } = await phone();
  await page.goto(srv.url + "/log.html");
  await page.fill("#room-name", "Kitchen");
  await page.click("#room-form button[type=submit]");
  const room = page.locator("section.room", { hasText: "Kitchen" });
  await room.waitFor();
  await room.locator('input[name="name"]').fill("Refrigerator");
  await room.locator('textarea[name="description"]').fill("Sat in 8 inches of water");
  await room.locator('input[name="value"]').fill("1,200.50");
  await room.locator('input[name="photo"]').check();
  await room.locator("form button[type=submit]").click();
  await page.locator("#grand-total").getByText("$1,200.50").waitFor();
  await page.locator("section.room", { hasText: "Kitchen" }).locator('input[name="name"]').fill("Cabinets");
  await page.locator("section.room", { hasText: "Kitchen" }).locator('input[name="value"]').fill("800");
  await page.locator("section.room", { hasText: "Kitchen" }).locator("form button[type=submit]").click();
  await page.locator("#grand-total").getByText("$2,000.50").waitFor();
  await noHorizontalScroll(page, "damage log");
  await shot(page, "damage-log");
  await page.reload();
  await page.locator("#grand-total").getByText("$2,000.50").waitFor();
  assert.match(await page.locator("section.room").innerText(), /Refrigerator[\s\S]*Photo taken: yes[\s\S]*Cabinets[\s\S]*Photo taken: no/);
  const stored = await page.evaluate(() => Object.keys(localStorage));
  assert.ok(stored.includes("tidemark.damageLog.v1"));
  assert.doesNotMatch(await page.evaluate(() => localStorage.getItem("tidemark.damageLog.v1")), /data:image/);
  await page.emulateMedia({ media: "print" });
  assert.equal(await page.locator(".tabbar").isVisible(), false);
  assert.equal(await page.locator("#print-head").isVisible(), true);
  assert.match(await page.locator("#print-meta").innerText(), /Total estimated value \$2,000\.50/);
  await shot(page, "damage-log-print");
  await context.close();
});

test("agents page logged out: sign-in shown, console hidden, all auth actions present", async () => {
  const { context, page } = await phone();
  await page.goto(srv.url + "/agents.html");
  await page.locator("#auth-status").getByText(/login library didn't load|Login isn't set up/).waitFor();
  assert.equal(await page.locator("#auth-card").isVisible(), true);
  assert.equal(await page.locator("#console").isVisible(), false);
  for (const name of ["Log in", "Sign up", "Forgot password?", "Continue with Google"]) {
    assert.equal(await page.getByRole("button", { name }).isVisible(), true, name);
  }
  await noHorizontalScroll(page, "agents");
  await shot(page, "agents-signed-out");
  // The agent API refuses without a token (server mock mirrors the real 401).
  const status = await page.evaluate(async () => (await fetch("/api/agent-chat", { method: "POST", body: "{}" })).status);
  assert.equal(status, 401);
  await context.close();
});

test("every page: no horizontal scroll at 390 px and touch targets >= 44 px", async () => {
  const { context, page } = await phone();
  for (const p of ["/", "/claim.html", "/log.html", "/how.html", "/resources.html", "/agents.html", "/offline.html"]) {
    await page.goto(srv.url + p);
    await noHorizontalScroll(page, p);
    const small = await page.evaluate(() => [...document.querySelectorAll(".btn, .tabbar a, select, input:not([type=checkbox]), .top-link, .linkbtn, footer.site a")]
      .filter((el) => el.offsetParent !== null)
      .map((el) => ({ el: el.outerHTML.slice(0, 60), h: el.getBoundingClientRect().height }))
      .filter((x) => x.h < 44));
    assert.deepEqual(small, [], `${p}: small targets`);
    if (p === "/how.html" || p === "/resources.html") await shot(page, p.slice(1, -5));
  }
  const res = await page.goto(srv.url + "/resources.html");
  assert.ok(res.ok());
  assert.equal(await page.locator('a[href="https://mcp-api.netlify.app/"]').count(), 1);
  await context.close();
});

test("PWA: service worker registers, never caches agent/config/auth, home works offline", async () => {
  const { context, page } = await phone();
  await page.goto(srv.url + "/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload(); // now controlled by the SW
  await page.evaluate(() => navigator.serviceWorker.controller !== null || new Promise((r) => navigator.serviceWorker.addEventListener("controllerchange", () => r(true))));
  await page.selectOption("#county", "127");
  await page.locator("#fema-card").getByText("Individual help is open for Volusia County.").waitFor();
  await page.goto(srv.url + "/agents.html");
  await page.locator("#auth-status").getByText(/login library didn't load|Login isn't set up/).waitFor();
  await page.evaluate(() => fetch("/api/config").catch(() => null));
  await page.evaluate(() => fetch("/api/agents").catch(() => null));
  const cached = await page.evaluate(async () => {
    const out = [];
    for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) out.push(new URL(r.url).pathname + new URL(r.url).search);
    return out;
  });
  assert.ok(cached.includes("/offline.html"));
  assert.ok(cached.some((u) => u.startsWith("/api/fema")));
  for (const u of cached) assert.doesNotMatch(u, /^\/api\/(agent|config)|agents\.html|\/js\/(auth|agents)\.js/, u);

  await context.setOffline(true);
  await page.goto(srv.url + "/");
  assert.equal(await page.locator("#offline-banner").isVisible(), true);
  await page.locator("#fema-card").getByText("Individual help is open for Volusia County.").waitFor();
  assert.match(await page.locator("#fema-card").innerText(), /offline|saved/i);
  await page.goto(srv.url + "/never-visited.html");
  await page.getByRole("heading", { name: "You're offline" }).waitFor();
  await shot(page, "offline");
  await context.setOffline(false);
  await context.close();
});

test("no Content Security Policy violations or page errors on any page", () => {
  assert.deepEqual(cspErrors, []);
});
