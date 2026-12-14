// Small DOM helpers. Text is always set with textContent, never innerHTML (secure-by-design rule 5).

/** h("p", {class: "x"}, "text", childNode) */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export const reducedMotion = () => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** Count up to n (micro-interaction from hig-ux-flows); instant when reduced motion is on. */
export function countUp(el, n, suffix = "") {
  // The animating number is hidden from screen readers; they get the final text once.
  const anim = h("span", { "aria-hidden": "true" });
  const final = h("span", { class: "visually-hidden" }, `${n}${suffix}`);
  clear(el).append(anim, final);
  if (reducedMotion() || n <= 0 || n > 2000) {
    anim.textContent = `${n}${suffix}`;
    return;
  }
  const start = performance.now();
  const dur = Math.min(900, 300 + n * 4);
  const step = (t) => {
    const p = Math.min(1, (t - start) / dur);
    anim.textContent = `${Math.round(n * (1 - Math.pow(1 - p, 3)))}${suffix}`;
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

/** Toast with an inline Undo, auto-dismissed after `ms` (default 8 s). One toast at a time. */
export function toast(message, onUndo, ms = 8000) {
  document.querySelector(".toast")?.remove();
  const t = h("div", { class: "toast", role: "status" }, h("span", {}, message));
  let timer;
  const close = () => { clearTimeout(timer); t.remove(); };
  if (onUndo) {
    t.append(" ", h("button", { class: "linkbtn", type: "button", onclick: () => { close(); onUndo(); } }, "Undo"));
  }
  document.body.append(t);
  timer = setTimeout(close, ms);
  return close;
}

export function chip(cls, label) {
  return h("span", { class: `chip ${cls}` }, label);
}

export function timeLabel(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "";
  return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

export function dateTimeLabel(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "";
  return d.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function daysLeftLabel(n) {
  if (n === 0) return "today";
  if (n === 1) return "1 day left";
  if (n > 1) return `${n} days left`;
  if (n === -1) return "1 day ago";
  return `${-n} days ago`;
}

export const CHECK_SVG = () => {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  const c = document.createElementNS(ns, "circle");
  c.setAttribute("cx", "12"); c.setAttribute("cy", "12"); c.setAttribute("r", "11"); c.setAttribute("fill", "currentColor");
  const p = document.createElementNS(ns, "path");
  p.setAttribute("d", "M7 12.5l3.2 3.2L17 9"); p.setAttribute("fill", "none"); p.setAttribute("stroke", "#062033");
  p.setAttribute("stroke-width", "2.4"); p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round");
  svg.append(c, p);
  return svg;
};

/** Show a check-mark pop with a message in a live region. */
export function popSaved(el, message) {
  clear(el);
  const wrap = h("span", { class: "pop" });
  wrap.append(CHECK_SVG());
  el.append(wrap, document.createTextNode(" " + message));
  clearTimeout(el._t);
  el._t = setTimeout(() => clear(el), 2500);
}
