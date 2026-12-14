// Damage log screen. Everything stays on this device (localStorage). No photos are stored.
import { loadLog, saveLog, addRoom, removeRoom, addItem, removeItem, roomTotal, totals, formatMoney } from "./damage-store.js";
import { h, clear, popSaved } from "./ui.js";
import { savedCounty } from "./counties.js";

const $ = (id) => document.getElementById(id);
let log = loadLog();
const openRooms = new Set(); // rooms whose "Add an item" form stays open across re-renders
const QUICK = ["Kitchen", "Living room", "Bedroom", "Bathroom", "Garage", "Roof", "Exterior", "Yard"];

for (const q of QUICK) {
  $("quick-rooms").append(h("button", { class: "btn", type: "button", onclick: () => { $("room-name").value = q; $("room-name").focus(); } }, q));
}

$("room-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const r = addRoom(log, $("room-name").value);
  if (!r.ok) { popError($("room-saved"), r.error); $("room-name").focus(); return; }
  persist();
  openRooms.add(r.room.id);
  $("room-name").value = "";
  render();
  popSaved($("room-saved"), `${r.room.name} added`);
  const form = document.querySelector(`[data-room="${r.room.id}"] input[name="name"]`);
  form?.focus();
});

$("claim-number").value = log.claimNumber;
$("claim-number").addEventListener("input", () => { log.claimNumber = $("claim-number").value; persist(); renderPrintMeta(); });

$("print-btn").addEventListener("click", () => { renderPrintMeta(); window.print(); });
$("clear-log").addEventListener("click", () => {
  if (!confirm("Delete every room and item from this phone? This can't be undone.")) return;
  log = { version: 1, claimNumber: "", rooms: [] };
  $("claim-number").value = "";
  persist();
  render();
});

render();

function persist() {
  if (!saveLog(log)) alert("Couldn't save on this phone. Your browser storage may be full or turned off.");
}

function popError(el, msg) {
  clear(el).append(h("span", { class: "denied" }, msg));
}

function render() {
  const t = totals(log);
  $("grand-total").textContent = formatMoney(t.cents);
  $("total-count").textContent = t.items
    ? `${t.items} item${t.items > 1 ? "s" : ""} in ${t.rooms} room${t.rooms > 1 ? "s" : ""} · photo taken for ${t.photos} of ${t.items}`
    : t.rooms ? `${t.rooms} room${t.rooms > 1 ? "s" : ""}, no items yet.` : "No items yet. Start by adding a room.";
  const wrap = clear($("rooms"));
  for (const room of log.rooms) wrap.append(roomCard(room));
  renderPrintMeta();
}

function renderPrintMeta() {
  const c = savedCounty();
  const parts = [`Printed ${new Date().toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" })}`];
  if (c) parts.push(`${c.name} County, Florida`);
  if (log.claimNumber) parts.push(`Claim number ${log.claimNumber}`);
  parts.push(`Total estimated value ${formatMoney(totals(log).cents)}`);
  $("print-meta").textContent = parts.join(" · ");
}

function roomCard(room) {
  const status = h("span", { class: "saved-pop", role: "status", "aria-live": "polite" });
  const items = h("div", {});
  for (const it of room.items) {
    items.append(h("div", { class: "item" },
      h("strong", {}, it.name),
      h("span", { class: "val" }, formatMoney(it.cents)),
      it.description ? h("p", { class: "desc" }, it.description) : null,
      h("div", { class: "meta" },
        h("span", { class: "small" }, it.photo ? "Photo taken: yes" : "Photo taken: no"),
        h("button", { class: "linkbtn no-print", type: "button", "aria-label": `Delete ${it.name}`, onclick: () => {
          removeItem(log, room.id, it.id); persist(); render();
        } }, "Delete"))));
  }
  if (!room.items.length) items.append(h("p", { class: "small" }, "No items yet. Add the first thing that was damaged."));

  const ids = { name: `n-${room.id}`, desc: `d-${room.id}`, val: `v-${room.id}`, photo: `p-${room.id}` };
  const form = h("form", { class: "no-print", novalidate: true, "data-room": room.id },
    h("div", { class: "field" }, h("label", { for: ids.name }, "Item"), h("input", { type: "text", id: ids.name, name: "name", maxlength: "80", placeholder: "Sofa", autocomplete: "off" })),
    h("div", { class: "field" }, h("label", { for: ids.desc }, "What happened"), h("textarea", { id: ids.desc, name: "description", maxlength: "500", rows: "2", placeholder: "Soaked by 8 inches of water" })),
    h("div", { class: "field" }, h("label", { for: ids.val }, "Estimated value (USD)"), h("input", { type: "text", id: ids.val, name: "value", inputmode: "decimal", placeholder: "450", autocomplete: "off" })),
    h("label", { class: "check", for: ids.photo }, h("input", { type: "checkbox", id: ids.photo, name: "photo" }), "I took a photo of this"),
    h("div", { class: "row" }, h("button", { class: "btn primary", type: "submit" }, "Save item"), status));
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const r = addItem(log, room.id, { name: fd.get("name"), description: fd.get("description"), value: fd.get("value"), photo: fd.get("photo") === "on" });
    if (!r.ok) { popError(status, r.error); return; }
    persist();
    openRooms.add(room.id);
    render();
    const again = document.querySelector(`[data-room="${room.id}"]`);
    if (again) {
      popSaved(again.querySelector(".saved-pop"), `${r.item.name} saved`);
      again.querySelector('input[name="name"]').focus();
    }
  });

  return h("section", { class: "room glass", "aria-label": room.name },
    h("div", { class: "room-head" },
      h("h2", {}, room.name),
      h("span", { class: "val" }, formatMoney(roomTotal(room)))),
    items,
    h("details", { class: "no-print", open: room.items.length === 0 || openRooms.has(room.id),
      ontoggle: (e) => { if (e.currentTarget.open) openRooms.add(room.id); else openRooms.delete(room.id); } },
      h("summary", { class: "btn" }, "Add an item"), form),
    h("button", { class: "linkbtn no-print", type: "button", onclick: () => {
      if (room.items.length && !confirm(`Delete ${room.name} and its ${room.items.length} item(s)?`)) return;
      removeRoom(log, room.id); persist(); render();
    } }, `Delete ${room.name}`));
}
