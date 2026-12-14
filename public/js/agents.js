// Agent Console (Agents page). super_admin only; the server re-checks on every call.
// Agents may NOT edit this file (decision D10). All agent text is rendered with textContent.
import { getClient, signIn, signUp, forgotPassword, updatePassword, continueWithGoogle, signOut, currentSession, onAuthChange, authedFetch } from "./auth.js";

const $ = (id) => document.getElementById(id);
const state = { agents: [], agent: null, messages: [], change: null, current: {} };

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
const status = (msg) => { $("auth-status").textContent = msg; };

// ---------- auth UI ----------
async function init() {
  try {
    await getClient();
  } catch (e) {
    status(`${e.message} You can still see the sign-in form, but signing in won't work until login is set up.`);
    return;
  }
  await onAuthChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") { $("reset-card").hidden = false; $("new-password").focus(); }
    refresh(session);
  });
  refresh(await currentSession());
}

function emailPw() {
  const email = $("email").value.trim();
  const password = $("password").value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status("Enter your email address."); $("email").focus(); return null; }
  return { email, password };
}

$("signin-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const v = emailPw();
  if (!v) return;
  if (v.password.length < 8) { status("Enter your password (at least 8 characters)."); return; }
  status("Signing in…");
  try { await signIn(v.email, v.password); status("Signed in."); } catch (err) { status(err.message); }
});
$("signup-btn").addEventListener("click", async () => {
  const v = emailPw();
  if (!v) return;
  if (v.password.length < 8) { status("Choose a password with at least 8 characters."); $("password").focus(); return; }
  status("Creating your account…");
  try { await signUp(v.email, v.password); status("Check your email to confirm your account, then log in."); } catch (err) { status(err.message); }
});
$("forgot-btn").addEventListener("click", async () => {
  const email = $("email").value.trim();
  if (!email) { status("Type your email above, then tap Forgot password again."); $("email").focus(); return; }
  try { await forgotPassword(email); status("If that email has an account, a reset link is on its way."); } catch (err) { status(err.message); }
});
$("google-btn").addEventListener("click", async () => {
  status("Opening Google…");
  try { await continueWithGoogle(); } catch (err) { status(err.message); }
});
$("reset-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pw = $("new-password").value;
  if (pw.length < 8) { status("Use at least 8 characters."); return; }
  try { await updatePassword(pw); $("reset-card").hidden = true; status("Password changed."); } catch (err) { status(err.message); }
});
$("signout-btn").addEventListener("click", async () => {
  await signOut().catch(() => {});
  resetConsole();
  refresh(null);
});

async function refresh(session) {
  $("auth-card").hidden = !!session;
  $("session-card").hidden = !session;
  if (!session) { $("console").hidden = true; return; }
  $("who").textContent = session.user?.email || "your account";
  const note = $("role-note");
  note.hidden = true;
  try {
    const res = await authedFetch("/api/agents");
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      note.textContent = res.status === 403 ? "This account isn't the owner's, so the Agents page stays locked."
        : res.status === 503 ? (data.error || "The Agents page is switched off right now.")
        : data.error || "Couldn't load the agents.";
      note.hidden = false;
      $("console").hidden = true;
      return;
    }
    state.agents = data.agents || [];
    $("model-note").textContent = data.modelOverride ? `All agents run on ${data.modelOverride} right now (AGENT_MODEL).` : "Each agent runs on its own model. Replies are capped in length by the server.";
    renderAgents();
    $("console").hidden = false;
  } catch (err) {
    note.textContent = err.message || "Couldn't load the agents.";
    note.hidden = false;
  }
}

// ---------- agents ----------
function renderAgents() {
  const list = clear($("agent-list"));
  for (const a of state.agents) {
    list.append(h("button", { class: "agent-card glass", type: "button", role: "listitem", "aria-pressed": state.agent?.name === a.name ? "true" : "false", onclick: () => pick(a) },
      h("div", { class: "who" }, `${a.displayName} · ${a.role}`),
      h("div", { class: "meta" }, `${a.name} · model ${a.model}${a.effectiveModel !== a.model ? ` (runs as ${a.effectiveModel})` : ""} · ${a.knowledge.length} knowledge file${a.knowledge.length === 1 ? "" : "s"}`),
      h("p", { class: "small" }, a.personality),
      h("details", { onclick: (e) => e.stopPropagation() }, h("summary", { class: "small" }, "Knowledge folder"),
        h("ul", { class: "plain" }, a.knowledge.map((k) => h("li", { class: "small" }, k))))));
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
  state.messages = [];
  clear($("chat-log"));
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
  const text = $("chat-input").value.trim();
  if (!text || !state.agent) return;
  state.messages.push({ role: "user", content: text });
  $("chat-log").append(h("div", { class: "msg user" }, text));
  $("chat-input").value = "";
  $("send-btn").disabled = true;
  $("chat-status").textContent = `${state.agent.displayName} is thinking…`;
  try {
    const res = await authedFetch("/api/agent-chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ agent: state.agent.name, messages: state.messages }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      state.messages.pop();
      $("chat-status").textContent = data.error || "Something went wrong.";
      return;
    }
    state.messages.push({ role: "assistant", content: data.reply || "(no reply)" });
    const shown = (data.reply || "").split(/\n```change[ \t]*\r?\n/)[0].trim();
    $("chat-log").append(h("div", { class: "msg assistant" }, shown || "(proposed a change: see below)"));
    $("chat-log").scrollTop = $("chat-log").scrollHeight;
    $("chat-status").textContent = `Answered by ${state.agent.displayName} on ${data.model}.`;
    if (data.change) showChange(data.change, data.current || {});
    else if (data.changeError) { hideChange(); $("chat-status").textContent = data.changeError; }
  } catch (err) {
    state.messages.pop();
    $("chat-status").textContent = err.message || "Couldn't reach the server.";
  } finally {
    $("send-btn").disabled = false;
  }
});

// ---------- proposed change + diff ----------
function hideChange() {
  state.change = null;
  $("change-card").hidden = true;
  clear($("change-files"));
  clear($("commit-result"));
}

const RISKY = [/<script/i, /fetch\(/, /\beval\b/, /innerHTML/, /new Function/, /import\(/, /document\.cookie/, /localStorage/];

async function showChange(change, current) {
  state.change = change;
  $("change-summary").textContent = `${state.agent.displayName} proposes: ${change.summary}`;
  const wrap = clear($("change-files"));
  clear($("commit-result"));
  const check = change.check || { ok: false, files: [] };
  for (let i = 0; i < change.files.length; i++) {
    const f = change.files[i];
    const c = check.files[i] || { ok: false, reason: "not checked" };
    const box = h("div", { class: "stack" });
    box.append(h("h3", {}, String(f.path)));
    if (!c.ok) box.append(h("p", { class: "denied" }, `Blocked: ${c.reason}`));
    const flags = [];
    if (String(f.path).startsWith("knowledge/")) flags.push("Changes a knowledge file. It will be fed into this agent's future prompts.");
    const hits = RISKY.filter((r) => r.test(String(f.content || ""))).map((r) => r.source.replace(/\\/g, ""));
    if (hits.length) flags.push(`Contains code worth a careful look: ${hits.join(", ")}`);
    for (const fl of flags) box.append(h("p", { class: "flag" }, `Check: ${fl}`));
    const pre = h("div", { class: "diff", role: "region", "aria-label": `Diff for ${f.path}`, tabindex: "0" }, "Loading the current version…");
    box.append(pre);
    wrap.append(box);
    loadCurrent(String(f.path), current).then((old) => renderDiff(pre, old, String(f.content ?? "")));
  }
  $("approve-btn").disabled = !check.ok;
  $("approve-btn").textContent = check.ok ? "Approve and commit to main" : "Can't approve: blocked paths";
  $("change-card").hidden = false;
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

function renderDiff(pre, oldText, newText) {
  clear(pre);
  if (oldText === null) pre.append(h("span", { class: "ctx" }, "(New file, or the current version isn't published on the site.)"));
  const lines = diffLines(oldText ?? "", newText);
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
  if (!c || !state.agent) return;
  if (!confirm(`Commit ${c.files.length} file(s) from ${state.agent.displayName} to main? Netlify will redeploy the live site.`)) return;
  const out = clear($("commit-result"));
  $("approve-btn").disabled = true;
  out.append(h("p", { class: "small" }, "Committing…"));
  try {
    const res = await authedFetch("/api/agent-commit", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ agent: state.agent.name, summary: c.summary, files: c.files.map((f) => ({ path: f.path, content: f.content })) }),
    });
    const data = await res.json().catch(() => ({}));
    clear(out);
    out.append(h("p", { class: res.ok ? "notice ok" : "notice error" }, res.ok ? `Committed. ${data.note || ""}` : `${data.error || "Commit failed."} ${(data.details || []).join("; ")}`));
    const list = h("ul", { class: "plain" });
    for (const cm of data.commits || []) {
      const url = typeof cm.url === "string" && cm.url.startsWith("https://github.com/") ? cm.url : null;
      list.append(h("li", { class: "small" }, url ? h("a", { href: url, rel: "noopener", target: "_blank" }, `${cm.path} (${String(cm.sha || "").slice(0, 7)})`) : cm.path));
    }
    out.append(list);
    if (res.ok) state.change = null;
  } catch (err) {
    clear(out).append(h("p", { class: "notice error" }, err.message || "Commit failed."));
  } finally {
    $("approve-btn").disabled = !state.change;
  }
});

init();
