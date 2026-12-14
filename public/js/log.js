// Damage log screen. Everything stays on this device (localStorage). No photos are stored.
import { loadLog, saveLog, addRoom, removeRoom, restoreRoom, addItem, updateItem, removeItem, restoreItem, roomTotal, totals, formatMoney } from "./damage-store.js";
import { h, clear, popSaved, toast } from "./ui.js";
import { savedCounty } from "./counties.js";

const $ = (id) => document.getElementById(id);
let log = loadLog();
const openRooms = new Set(); // rooms whose "Add an item" form stays open across re-renders
const QUICK = ["Kitchen", "Living room", "Bedroom", "Bathroom", "Garage", "Roof", "Exterior", "Yard"];
const SAVE_FAIL = "Couldn't save on this phone. Storage may be full. Print or screenshot your log now.";

for (const q of QUICK) {
  $("quick-rooms").append(h("button", { class: "btn", type: "button", onclick: () => createRoom(q) }, q));
}

function createRoom(name) {
  const r = addRoom(log, name);
  if (!r.ok) { popError($("room-saved"), r.error); $("room-name").focus(); return; }
  const saved = persist();
  openRooms.add(r.room.id);
  $("room-name").value = "";
  render();
  if (saved) popSaved($("room-saved"), `${r.room.name} added`);
  document.querySelector(`[data-room="${r.room.id}"] input[name="name"]`)?.focus();
}

$("room-form").addEventListener("submit", (e) => {
  e.preventDefault();
  createRoom($("room-name").value);
});

$("claim-number").value = log.claimNumber;
$("claim-number").addEventListener("input", () => { log.claimNumber = $("claim-number").value; persist(); renderPrintMeta(); });

$("print-btn").addEventListener("click", () => { if (!totals(log).items) return; renderPrintMeta(); window.print(); });
$("clear-log").addEventListener("click", () => {
  if (!confirm("Delete every room and item from this phone? This can't be undone.")) return;
  log = { version: 1, claimNumber: "", rooms: [] };
  $("claim-number").value = "";
  persist();
  render();
});

render();

/** Saves the log. Returns true on success; on failure shows an inline error and returns false. */
function persist() {
  const ok = saveLog(log);
  const err = $("save-error");
  err.textContent = ok ? "" : SAVE_FAIL;
  err.hidden = ok;
  return ok;
}

function popError(el, msg) {
  clear(el).append(h("span", { class: "denied" }, msg));
}

function itemValue(cents) { return cents > 0 ? formatMoney(cents) : "Not estimated"; }

function render() {
  const t = totals(log);
  $("grand-total").textContent = formatMoney(t.cents);
  $("total-count").textContent = t.items
    ? `${t.items} item${t.items > 1 ? "s" : ""} in ${t.rooms} room${t.rooms > 1 ? "s" : ""} · photo taken for ${t.photos} of ${t.items}`
    : t.rooms ? `${t.rooms} room${t.rooms > 1 ? "s" : ""}, no items yet.` : "No items yet. Start by adding a room.";
  $("print-btn").disabled = t.items === 0;
  $("print-hint").hidden = t.items > 0;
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
  let editId = null;
  let startEdit = () => {};
  const items = h("div", {});
  for (const it of room.items) {
    items.append(h("div", { class: "item" },
      h("strong", {}, it.name),
      h("span", { class: "val" }, itemValue(it.cents)),
      it.description ? h("p", { class: "desc" }, it.description) : null,
      h("div", { class: "meta" },
        h("span", { class: "small" }, it.photo ? "Photo taken: yes" : "Photo taken: no"),
        h("button", { class: "linkbtn no-print", type: "button", "aria-label": `Edit ${it.name}`, onclick: () => startEdit(it) }, "Edit"),
        h("button", { class: "linkbtn no-print", type: "button", "aria-label": `Delete ${it.name}`, onclick: () => {
          const removed = removeItem(log, room.id, it.id);
          if (!removed) return;
          persist();
          render();
          toast(`${it.name} deleted.`, () => {
            if (restoreItem(log, room.id, removed.item, removed.index)) { persist(); render(); }
          });
        } }, "Delete"))));
  }
  if (!room.items.length) items.append(h("p", { class: "small" }, "No items yet. Add the first thing that was damaged."));

  const ids = { name: `n-${room.id}`, desc: `d-${room.id}`, val: `v-${room.id}`, valHint: `vh-${room.id}`, photo: `p-${room.id}` };
  const submitBtn = h("button", { class: "btn primary", type: "submit" }, "Save item");
  const cancelBtn = h("button", { class: "linkbtn", type: "button", hidden: true }, "Cancel edit");
  const form = h("form", { class: "no-print", novalidate: true, "data-room": room.id },
    h("div", { class: "field" }, h("label", { for: ids.name }, "Item"), h("input", { type: "text", id: ids.name, name: "name", maxlength: "80", placeholder: "e.g. Sofa", autocomplete: "off" })),
    h("div", { class: "field" }, h("label", { for: ids.desc }, "What happened"), h("textarea", { id: ids.desc, name: "description", maxlength: "500", rows: "2", placeholder: "e.g. Soaked by 8 inches of water" })),
    h("div", { class: "field" }, h("label", { for: ids.val }, "Estimated value (USD)"),
      h("span", { class: "hint", id: ids.valHint }, "Leave blank if you don't know yet."),
      h("input", { type: "text", id: ids.val, name: "value", inputmode: "decimal", placeholder: "e.g. 450", autocomplete: "off", "aria-describedby": ids.valHint })),
    h("label", { class: "check", for: ids.photo }, h("input", { type: "checkbox", id: ids.photo, name: "photo" }), "I took a photo of this"),
    h("div", { class: "row" }, submitBtn, cancelBtn, status));

  const details = h("details", { class: "no-print", open: room.items.length === 0 || openRooms.has(room.id),
    ontoggle: (e) => { if (e.currentTarget.open) openRooms.add(room.id); else openRooms.delete(room.id); } },
    h("summary", { class: "btn" }, "Add an item"), form);

  const stopEdit = () => {
    editId = null;
    form.reset();
    submitBtn.textContent = "Save item";
    cancelBtn.hidden = true;
    clear(status);
  };
  cancelBtn.addEventListener("click", stopEdit);
  startEdit = (it) => {
    editId = it.id;
    details.open = true;
    form.elements.name.value = it.name;
    form.elements.description.value = it.description || "";
    form.elements.value.value = it.cents > 0 ? (it.cents / 100).toFixed(2) : "";
    form.elements.photo.checked = it.photo;
    submitBtn.textContent = "Update item";
    cancelBtn.hidden = false;
    form.elements.name.focus();
    form.scrollIntoView({ block: "center" });
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const data = { name: fd.get("name"), description: fd.get("description"), value: fd.get("value"), photo: fd.get("photo") === "on" };
    const wasEditing = editId !== null;
    const r = wasEditing ? updateItem(log, room.id, editId, data) : addItem(log, room.id, data);
    if (!r.ok) { popError(status, r.error); return; }
    const saved = persist();
    openRooms.add(room.id);
    render();
    const again = document.querySelector(`[data-room="${room.id}"]`);
    if (again) {
      if (saved) popSaved(again.querySelector(".saved-pop"), `${r.item.name} ${wasEditing ? "updated" : "saved"}`);
      again.querySelector('input[name="name"]').focus();
    }
  });

  return h("section", { class: "room glass", "aria-label": room.name },
    h("div", { class: "room-head" },
      h("h2", {}, room.name),
      h("span", { class: "val" }, formatMoney(roomTotal(room)))),
    items,
    details,
    h("button", { class: "linkbtn no-print", type: "button", onclick: () => {
      const removed = removeRoom(log, room.id);
      if (!removed) return;
      persist();
      render();
      toast(`${room.name} deleted.`, () => {
        if (restoreRoom(log, removed.room, removed.index)) { persist(); render(); }
      });
    } }, `Delete ${room.name}`));
}
