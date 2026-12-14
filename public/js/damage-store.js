// Damage log model. Saved ONLY on this device in localStorage; no photos are stored,
// only whether one was taken (decisions D3 and D14). Pure functions + a storage adapter.

export const LOG_KEY = "tidemark.damageLog.v1";
export const LIMITS = { rooms: 50, itemsPerRoom: 200, name: 60, item: 80, description: 500, maxCents: 100_000_000_00 };

export function emptyLog() {
  return { version: 1, claimNumber: "", rooms: [] };
}

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const newId = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);

/** Validate and clean anything read back from storage. */
export function sanitizeLog(raw) {
  const log = emptyLog();
  if (!raw || typeof raw !== "object") return log;
  log.claimNumber = str(raw.claimNumber, 40);
  for (const r of Array.isArray(raw.rooms) ? raw.rooms.slice(0, LIMITS.rooms) : []) {
    const name = str(r?.name, LIMITS.name);
    if (!name) continue;
    const room = { id: str(r.id, 64) || newId(), name, items: [] };
    for (const it of Array.isArray(r.items) ? r.items.slice(0, LIMITS.itemsPerRoom) : []) {
      const iname = str(it?.name, LIMITS.item);
      if (!iname) continue;
      const cents = Number.isInteger(it.cents) && it.cents >= 0 && it.cents <= LIMITS.maxCents ? it.cents : 0;
      room.items.push({ id: str(it.id, 64) || newId(), name: iname, description: str(it.description, LIMITS.description), cents, photo: it.photo === true });
    }
    log.rooms.push(room);
  }
  return log;
}

export function loadLog(storage = globalThis.localStorage) {
  try {
    return sanitizeLog(JSON.parse(storage.getItem(LOG_KEY) || "null"));
  } catch {
    return emptyLog();
  }
}

export function saveLog(log, storage = globalThis.localStorage) {
  try {
    storage.setItem(LOG_KEY, JSON.stringify(sanitizeLog(log)));
    return true;
  } catch {
    return false;
  }
}

/** "$1,234.56" or "1234.56" or "1,234" → cents (integer), or null if not a valid amount. */
export function parseMoney(input) {
  if (input === null || input === undefined) return null;
  const s = String(input).trim().replace(/[$,\s]/g, "");
  if (s === "") return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const [whole, frac = ""] = s.split(".");
  const cents = Number(whole) * 100 + Number((frac + "00").slice(0, 2));
  return cents <= LIMITS.maxCents ? cents : null;
}

export function formatMoney(cents) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format((cents || 0) / 100);
}

export function addRoom(log, name) {
  const n = str(name, LIMITS.name);
  if (!n) return { ok: false, error: "Give the room a name." };
  if (log.rooms.length >= LIMITS.rooms) return { ok: false, error: "That's the most rooms this log can hold." };
  const room = { id: newId(), name: n, items: [] };
  log.rooms.push(room);
  return { ok: true, room };
}

/** Removes a room; returns { room, index } so it can be put back (Undo), or null. */
export function removeRoom(log, roomId) {
  const index = log.rooms.findIndex((r) => r.id === roomId);
  if (index < 0) return null;
  const [room] = log.rooms.splice(index, 1);
  return { room, index };
}

export function restoreRoom(log, room, index) {
  if (log.rooms.some((r) => r.id === room.id) || log.rooms.length >= LIMITS.rooms) return false;
  log.rooms.splice(Math.min(index, log.rooms.length), 0, room);
  return true;
}

export function addItem(log, roomId, { name, description, value, photo }) {
  const room = log.rooms.find((r) => r.id === roomId);
  if (!room) return { ok: false, error: "That room is gone." };
  const n = str(name, LIMITS.item);
  if (!n) return { ok: false, error: "Name the item, for example \"Sofa\" or \"Drywall\"." };
  const cents = parseMoney(value);
  if (cents === null) return { ok: false, error: "Enter the value as a number, like 450 or 1,200.50." };
  if (room.items.length >= LIMITS.itemsPerRoom) return { ok: false, error: "That's the most items one room can hold." };
  const item = { id: newId(), name: n, description: str(description, LIMITS.description), cents, photo: photo === true };
  room.items.push(item);
  return { ok: true, item };
}

/** Edit an item in place (same checks as addItem). */
export function updateItem(log, roomId, itemId, { name, description, value, photo }) {
  const room = log.rooms.find((r) => r.id === roomId);
  const item = room?.items.find((i) => i.id === itemId);
  if (!item) return { ok: false, error: "That item is gone." };
  const n = str(name, LIMITS.item);
  if (!n) return { ok: false, error: "Name the item, for example \"Sofa\" or \"Drywall\"." };
  const cents = parseMoney(value);
  if (cents === null) return { ok: false, error: "Enter the value as a number, like 450 or 1,200.50." };
  Object.assign(item, { name: n, description: str(description, LIMITS.description), cents, photo: photo === true });
  return { ok: true, item };
}

/** Removes an item; returns { item, index } so it can be put back (Undo), or null. */
export function removeItem(log, roomId, itemId) {
  const room = log.rooms.find((r) => r.id === roomId);
  const index = room ? room.items.findIndex((i) => i.id === itemId) : -1;
  if (index < 0) return null;
  const [item] = room.items.splice(index, 1);
  return { item, index };
}

export function restoreItem(log, roomId, item, index) {
  const room = log.rooms.find((r) => r.id === roomId);
  if (!room || room.items.some((i) => i.id === item.id) || room.items.length >= LIMITS.itemsPerRoom) return false;
  room.items.splice(Math.min(index, room.items.length), 0, item);
  return true;
}

export function roomTotal(room) {
  return room.items.reduce((s, i) => s + i.cents, 0);
}

export function totals(log) {
  let cents = 0, items = 0, photos = 0;
  for (const r of log.rooms) for (const i of r.items) { cents += i.cents; items++; if (i.photo) photos++; }
  return { cents, items, photos, rooms: log.rooms.length };
}
