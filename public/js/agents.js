// Agent Console (Agents page). super_admin only; the server re-checks on every call.
// Agents may NOT edit this file (decision D10). All agent text is rendered with textContent.
import { getClient, signIn, signUp, forgotPassword, updatePassword, continueWithGoogle, signOut, currentSession, onAuthChange, authedFetch } from "./auth.js";

const $ = (id) => document.getElementById(id);
const state = { agents: [], agent: null, messages: [], change: null, current: {}, chatSeq: 0, loadSeq: 0 };

function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

/** One notice element: kind "error" (role=alert), "ok" or "" (role=status). Empty text hides it. */
function notice(el, text, kind = "") {
  el.setAttribute("role", kind === "error" ? "alert" : "status");
  el.className = kind ? `notice ${kind}` : "notice";
  el.textContent = text || "";
  el.hidden = !text;
}
const status = (msg, kind = "") => notice($("auth-status"), msg, kind);

// The Agents page doesn't load pwa.js (D19), so it keeps its own offline banner in sync.
const syncOnline = () => { $("offline-banner").hidden = navigator.onLine; };
addEventListener("online", syncOnline);
addEventListener("offline", syncOnline);
syncOnline();

// ---------- auth UI ----------
async function init() {
  try {
    await getClient();
  } catch (e) {
    status(`${e.message} You can still see the sign-in form, but signing in won't work until login is set up.`, "error");
    return;
  }
  await onAuthChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") showReset();
    refresh(session);
  });
  refresh(await currentSession());
}

const AUTH_BUTTONS = ["signin-btn", "signup-btn", "google-btn", "forgot-btn"];
function busy(on) { for (const id of AUTH_BUTTONS) $(id).disabled = on; }

function invalid(input, msg) {
  input.setAttribute("aria-invalid", "true");
  input.setAttribute("aria-describedby", "auth-status");
  status(msg, "error");
  input.focus();
  return null;
}
for (const id of ["email", "password"]) {
  $(id).addEventListener("input", (e) => { e.target.removeAttribute("aria-invalid"); e.target.removeAttribute("aria-describedby"); });
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function emailPw() {
  const email = $("email").value.trim();
  const password = $("password").value;
  if (!EMAIL.test(email)) return invalid($("email"), "Enter your email address.");
  if (password.length < 8) return invalid($("password"), "Your password is at least 8 characters.");
  return { email, password };
}

async function authAction(working, fn, done) {
  busy(true);
  status(working);
  try {
    await fn();
    if (done) status(done, "ok");
  } catch (err) {
    status(err?.message || "Something went wrong. Try again.", "error");
  } finally {
    busy(false);
  }
}

$("signin-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const v = emailPw();
  if (v) authAction("Signing in…", () => signIn(v.email, v.password), "Signed in.");
});
$("signup-btn").addEventListener("click", () => {
  const v = emailPw();
  if (v) authAction("Creating your account…", () => signUp(v.email, v.password), "Check your email to confirm your account, then log in.");
});
$("forgot-btn").addEventListener("click", () => {
  const email = $("email").value.trim();
  if (!EMAIL.test(email)) return invalid($("email"), "Enter your email above first, then tap Forgot password.");
  authAction("Sending a reset link…", () => forgotPassword(email), "If that email has an account, a reset link is on its way.");
});
$("google-btn").addEventListener("click", () => authAction("Opening Google…", () => continueWithGoogle()));

// ---------- password reset (its own notice: #auth-card is hidden while signed in) ----------
function showReset() {
  $("reset-card").hidden = false;
  $("reset-form").hidden = false;
  notice($("reset-status"), "");
  $("new-password").focus();
}
$("new-password").addEventListener("input", (e) => e.target.removeAttribute("aria-invalid"));
$("reset-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("new-password");
  const out = $("reset-status");
  if (input.value.length < 8) {
    input.setAttribute("aria-invalid", "true");
    notice(out, "Your new password needs at least 8 characters.", "error");
    input.focus();
    return;
  }
  $("reset-btn").disabled = true;
  notice(out, "Saving your new password…");
  try {
    await updatePassword(input.value);
    input.value = "";
    $("reset-form").hidden = true;
    notice(out, "Password changed. You're signed in.", "ok");
    $("session-h").focus();
  } catch (err) {
    notice(out, err?.message || "Couldn't save the new password. Try again.", "error");
  } finally {
    $("reset-btn").disabled = false;
  }
});

$("signout-btn").addEventListener("click", async () => {
  await signOut().catch(() => {});
  $("reset-card").hidden = true;
  resetConsole();
  refresh(null);
});

async function refresh(session) {
  const seq = ++state.loadSeq;
  $("auth-card").hidden = !!session;
  $("session-card").hidden = !session;
  const note = $("role-note");
  if (!session) { $("console").hidden = true; notice(note, ""); return; }
  $("who").textContent = session.user?.email || "your account";
  if ($("console").hidden) notice(note, "Loading the team…");
  try {
    const res = await authedFetch("/api/agents");
    const data = await res.json().catch(() => ({}));
    if (seq !== state.loadSeq) return; // a newer sign-in state took over
    if (!res.ok) {
      notice(note, res.status === 403 ? "This account isn't the owner's, so the Agents page stays locked."
        : res.status === 503 ? (data.error || "The Agents page is switched off right now.")
        : data.error || "Couldn't load the agents.", "error");
      $("console").hidden = true;
      return;
    }
    notice(note, "");
    state.agents = Array.isArray(data.agents) ? data.agents : [];
    $("model-note").textContent = data.modelOverride ? `All agents run on ${data.modelOverride} right now (AGENT_MODEL).` : "Each agent runs on its own model. Replies are capped in length by the server.";
    renderAgents();
    $("console").hidden = false;
  } catch (err) {
    if (seq !== state.loadSeq) return;
    notice(note, err?.message || "Couldn't load the agents.", "error");
  }
}

// ---------- agents ----------
function renderAgents() {
  const list = clear($("agent-list"));
  if (!state.agents.length) { list.append(h("li", { class: "small" }, "No agents found.")); return; }
  for (const a of state.agents) {
    const selected = state.agent?.name === a.name;
    const files = Array.isArray(a.knowledge) ? a.knowledge : [];
    list.append(h("li", { class: "agent-card glass" },
      h("div", { class: "who" }, `${a.displayName} · ${a.role}`),
      h("div", { class: "meta" }, `${a.name} · model ${a.model}${a.effectiveModel !== a.model ? ` (runs as ${a.effectiveModel})` : ""} · ${files.length} knowledge file${files.length === 1 ? "" : "s"}`),
      h("p", { class: "small" }, a.personality),
      h("div", { class: "row" },
        h("button", { type: "button", class: selected ? "btn primary" : "btn", "aria-pressed": selected ? "true" : "false", onclick: () => pick(a) }, `Chat with ${a.displayName}`)),
      h("details", {}, h("summary", { class: "small" }, "Knowledge folder"),
        h("ul", { class: "plain" }, files.map((k) => h("li", { class: "small" }, k))))));
  }
}

function pick(a) {
  state.agent = a;
  resetChat();
  $("chat-name").textContent = `${a.displayName} (${a.name})`;
  $("chat-card").hidden = false;
  renderAgents();
  $("chat-input").focus();
}

function resetChat() {
  state.chatSeq++; // a reply still in flight for the old chat is dropped
  state.messages = [];
  clear($("chat-log"));
  notice($("chat-error"), "");
  $("chat-status").textContent = "";
  $("send-btn").disabled = false;
  hideChange();
}
function resetConsole() {
  state.agents = []; state.agent = null;
  resetChat();
  $("chat-card").hidden = true;
}
$("new-chat").addEventListener("click", resetChat);

// ---------- chat ----------
$("chat-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const input = $("chat-input");
  const text = input.value.trim();
  if (!text || !state.agent) return;
  const agent = state.agent;
  const seq = state.chatSeq;
  const errBox = $("chat-error");
  notice(errBox, "");
  state.messages.push({ role: "user", content: text });
  const bubble = h("div", { class: "msg user" }, text);
  $("chat-log").append(bubble);
  input.value = "";
  $("send-btn").disabled = true;
  $("chat-status").textContent = `${agent.displayName} is thinking…`;

  const fail = (detail) => {
    if (seq !== state.chatSeq) return;
    state.messages.pop();
    bubble.remove();
    input.value = input.value.trim() ? `${text}\n\n${input.value}` : text;
    $("chat-status").textContent = "";
    notice(errBox, `Couldn't reach ${agent.displayName}. Your message is still in the box.${detail ? ` ${detail}` : ""}`, "error");
    input.focus();
  };
  try {
    const res = await authedFetch("/api/agent-chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ agent: agent.name, messages: state.messages }),
    });
    const data = await res.json().catch(() => ({}));
    if (seq !== state.chatSeq) return;
    if (!res.ok) return fail(typeof data.error === "string" ? data.error : "");
    state.messages.push({ role: "assistant", content: data.reply || "(no reply)" });
    const shown = (data.reply || "").split(/\n```change[ \t]*\r?\n/)[0].trim();
    $("chat-log").append(h("div", { class: "msg assistant" }, shown || "(proposed a change: see below)"));
    $("chat-log").scrollTop = $("chat-log").scrollHeight;
    $("chat-status").textContent = `Answered by ${agent.displayName} on ${data.model}.`;
    if (data.change) showChange(data.change, data.current || {});
    else if (data.changeError) { hideChange(); $("chat-status").textContent = data.changeError; }
  } catch (err) {
    fail(err?.message || "");
  } finally {
    if (seq === state.chatSeq) $("send-btn").disabled = false;
  }
});

// ---------- review rules: start (pure code; tests/unit/agents-review.test.mjs loads this block) ----------
/** Code worth a careful look before approving (F2). Counted per file: a rule is "new" if the change adds a match. */
export const RISKY = [
  [/<script/gi, "<script"],
  [/\bfetch\s*\(/g, "fetch("],
  [/\beval\b/g, "eval"],
  [/\b(?:innerHTML|outerHTML|insertAdjacentHTML)\b/g, "innerHTML / outerHTML / insertAdjacentHTML"],
  [/\bdocument\.write/g, "document.write"],
  [/\bnew\s+Function\b/g, "new Function"],
  [/\bimport\s*\(/g, "import("],
  [/\bdocument\.cookie\b/g, "document.cookie"],
  [/\bnavigator\.sendBeacon\b/g, "navigator.sendBeacon"],
  [/\bXMLHttpRequest\b/g, "XMLHttpRequest"],
  [/\bWebSocket\b/g, "WebSocket"],
  [/\bserviceWorker\s*\.\s*register\b/g, "serviceWorker.register"],
  [/\blocation(?:\.href)?\s*=(?!=)/g, "location = / location.href ="],
  [/\blocation\s*\.\s*(?:assign|replace)\s*\(/g, "location.assign / location.replace"],
];
/** Normal in this app (damage log, claim clock), so informational only. */
export const INFO = [[/\b(?:localStorage|sessionStorage)\b/g, "localStorage"]];
const SCRIPT_FILE = /\.(?:m?js|cjs)$/i;
const SCRIPT_LINE = /<script|\bsrc\s*=/i;

const count = (re, text) => (text.match(re) || []).length;

/** Line diff (LCS). Falls back to "all removed / all added" for very large files. */
export function diffLines(a, b) {
  const x = a.split("\n"), y = b.split("\n");
  if (x.length * y.length > 4_000_000) return [...x.map((t) => ["-", t]), ...y.map((t) => ["+", t])];
  const n = x.length, m = y.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = x[i] === y[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (x[i] === y[j]) { out.push([" ", x[i]]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push(["-", x[i++]]);
    else out.push(["+", y[j++]]);
  }
  while (i < n) out.push(["-", x[i++]]);
  while (j < m) out.push(["+", y[j++]]);
  return out;
}

/**
 * Flags for one proposed file. oldText is null for a new (or unpublished) file.
 * @returns {{level:"risk"|"info", text:string}[]}
 */
export function reviewFlags(path, oldText, newText, lines = diffLines(oldText ?? "", newText)) {
  const flags = [];
  const p = String(path);
  const before = oldText ?? "";
  if (p.startsWith("knowledge/")) flags.push({ level: "risk", text: "Changes a knowledge file. It will be fed into this agent's future prompts." });
  if (oldText === null && SCRIPT_FILE.test(p)) flags.push({ level: "risk", text: "New script file. Read every line before approving." });
  const added = lines.filter((l) => l[0] === "+").map((l) => l[1]);
  const newHits = [], oldHits = [];
  for (const [re, label] of RISKY) {
    const grew = count(re, newText) > count(re, before) || added.some((t) => count(re, t) > 0);
    if (grew) newHits.push(label);
    else if (count(re, newText) > 0) oldHits.push(label);
  }
  if (newHits.length) flags.push({ level: "risk", text: `Adds code worth a careful look: ${newHits.join(", ")}` });
  const tagged = [];
  lines.forEach((l, k) => { if (l[0] === "+" && SCRIPT_LINE.test(l[1])) tagged.push(k); });
  if (tagged.length) {
    const shown = tagged.slice(0, 5).map((k) => lines[k][1].trim().slice(0, 120));
    flags.push({ level: "risk", text: `${tagged.length} changed line${tagged.length === 1 ? "" : "s"} load a script or set src=: ${shown.join(" | ")}${tagged.length > 5 ? " | …" : ""}` });
  }
  if (oldHits.length) flags.push({ level: "info", text: `Already in the file, unchanged: ${oldHits.join(", ")}` });
  for (const [re, label] of INFO) {
    if (count(re, newText) > 0) flags.push({ level: "info", text: `Uses ${label}. Normal for the damage log and claim clock, but the login session is stored there too: make sure it isn't read or sent anywhere.` });
  }
  return flags;
}
// ---------- review rules: end ----------

// ---------- proposed change + diff ----------
function hideChange() {
  state.change = null;
  $("change-card").hidden = true;
  clear($("change-files"));
  clear($("commit-result"));
  $("approve-btn").disabled = true;
  $("approve-btn").textContent = "Loading the changes…";
}

async function showChange(change, current) {
  state.change = change;
  const approve = $("approve-btn");
  approve.disabled = true;
  approve.textContent = "Loading the changes…";
  $("change-summary").textContent = `${state.agent.displayName} proposes: ${change.summary}`;
  const wrap = clear($("change-files"));
  clear($("commit-result"));
  const check = change.check || { ok: false, files: [] };
  const files = Array.isArray(change.files) ? change.files : [];
  const jobs = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    const path = String(f?.path);
    const content = String(f?.content ?? "");
    const c = check.files?.[i] || { ok: false, reason: "not checked" };
    const box = h("div", { class: "stack" });
    box.append(h("h3", {}, path));
    if (!c.ok) box.append(h("p", { class: "denied" }, `Blocked: ${c.reason}`));
    const flagBox = h("div", {});
    const pre = h("div", { class: "diff", role: "region", "aria-label": `Diff for ${path}`, tabindex: "0" }, "Loading the current version…");
    box.append(flagBox, pre);
    wrap.append(box);
    jobs.push(loadCurrent(path, current).then((old) => {
      if (state.change !== change) return;
      const lines = diffLines(old ?? "", content);
      renderDiff(pre, old, lines);
      for (const fl of reviewFlags(path, old, content, lines)) {
        flagBox.append(h("p", { class: fl.level === "risk" ? "flag" : "small" }, fl.level === "risk" ? `Check: ${fl.text}` : `Note: ${fl.text}`));
      }
    }));
  }
  $("change-card").hidden = false;
  const head = $("change-h");
  head.focus({ preventScroll: true });
  head.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });

  await Promise.all(jobs);
  if (state.change !== change) return;
  const ok = check.ok === true && files.length > 0;
  approve.disabled = !ok;
  approve.textContent = ok ? "Approve and commit to main" : "Can't approve: blocked paths";
}

async function loadCurrent(path, current) {
  if (Object.prototype.hasOwnProperty.call(current, path)) return current[path];
  if (!/^public\/[A-Za-z0-9._/-]+$/.test(path)) return null;
  try {
    const res = await fetch(`/${path.slice("public/".length)}?__fresh=${Date.now()}`, { cache: "no-store" });
    return res.ok ? await res.text() : null;
  } catch {
    return null;
  }
}

function renderDiff(pre, oldText, lines) {
  clear(pre);
  if (oldText === null) pre.append(h("span", { class: "ctx" }, "(New file, or the current version isn't published on the site.)"));
  let shown = 0;
  for (let k = 0; k < lines.length; k++) {
    const [op, text] = lines[k];
    // Show changed lines with 2 lines of context; collapse the rest.
    const near = lines.slice(Math.max(0, k - 2), k + 3).some((l) => l[0] !== " ");
    if (op === " " && !near) { if (pre.lastChild?.dataset?.gap !== "1") { const g = h("span", { class: "ctx" }, "  …"); g.dataset.gap = "1"; pre.append(g); } continue; }
    pre.append(h("span", { class: op === "+" ? "add" : op === "-" ? "del" : "ctx" }, `${op} ${text}`));
    shown++;
  }
  if (!shown) pre.append(h("span", { class: "ctx" }, "(No changes.)"));
}

$("discard-btn").addEventListener("click", hideChange);

$("approve-btn").addEventListener("click", async () => {
  const c = state.change;
  const approve = $("approve-btn");
  if (!c || !state.agent || approve.disabled) return;
  if (!confirm(`Commit ${c.files.length} file(s) from ${state.agent.displayName} to main? Netlify will redeploy the live site.`)) return;
  const out = clear($("commit-result"));
  approve.disabled = true;
  approve.textContent = "Committing…";
  let committed = false;
  try {
    const res = await authedFetch("/api/agent-commit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ agent: state.agent.name, summary: c.summary, files: c.files.map((f) => ({ path: f.path, content: f.content })) }),
    });
    const data = await res.json().catch(() => ({}));
    committed = res.ok;
    clear(out);
    out.append(h("p", { class: res.ok ? "notice ok" : "notice error", role: res.ok ? "status" : "alert" },
      res.ok ? "Committed. Netlify is redeploying. This takes about a minute." : `${data.error || "Commit failed."} ${(Array.isArray(data.details) ? data.details : []).join("; ")}`));
    const list = h("ul", { class: "plain" });
    for (const cm of Array.isArray(data.commits) ? data.commits : []) {
      const url = typeof cm.url === "string" && cm.url.startsWith("https://github.com/") ? cm.url : null;
      list.append(h("li", { class: "small" }, url ? h("a", { href: url, rel: "noopener", target: "_blank" }, `${cm.path} (${String(cm.sha || "").slice(0, 7)})`) : String(cm.path)));
    }
    out.append(list);
  } catch (err) {
    clear(out).append(h("p", { class: "notice error", role: "alert" }, err?.message || "Commit failed."));
  } finally {
    if (committed) {
      state.change = null;
      approve.disabled = true;
      approve.textContent = "Committed";
    } else if (state.change === c) {
      approve.disabled = false;
      approve.textContent = "Approve and commit to main";
    }
  }
});

init();
