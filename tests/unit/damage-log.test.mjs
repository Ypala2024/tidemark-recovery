import test from "node:test";
import assert from "node:assert/strict";
import { emptyLog, addRoom, addItem, removeItem, removeRoom, totals, roomTotal, parseMoney, formatMoney, saveLog, loadLog, sanitizeLog, LOG_KEY } from "../../public/js/damage-store.js";
import { saveClaimDates, loadClaimDates, CLAIM_KEY } from "../../public/js/claim-store.js";
import { COUNTIES, saveCounty, savedCounty, COUNTY_KEY } from "../../public/js/counties.js";

const memStorage = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), _m: m }; };

test("rooms, items, totals", () => {
  const log = emptyLog();
  const k = addRoom(log, "  Kitchen ").room;
  assert.equal(k.name, "Kitchen");
  addItem(log, k.id, { name: "Fridge", description: "Flooded", value: "$1,200.50", photo: true });
  addItem(log, k.id, { name: "Cabinets", description: "", value: "800", photo: false });
  const b = addRoom(log, "Bedroom").room;
  addItem(log, b.id, { name: "Mattress", value: "350.5", photo: true });
  assert.equal(roomTotal(k), 200050);
  assert.deepEqual(totals(log), { cents: 235100, items: 3, photos: 2, rooms: 2 });
  assert.equal(formatMoney(235100), "$2,351.00");
  removeItem(log, k.id, k.items[0].id);
  assert.equal(totals(log).cents, 115050);
  removeRoom(log, b.id);
  assert.equal(totals(log).rooms, 1);
});

test("validation messages", () => {
  const log = emptyLog();
  assert.equal(addRoom(log, "   ").ok, false);
  const r = addRoom(log, "Garage").room;
  assert.equal(addItem(log, r.id, { name: "", value: "1" }).ok, false);
  assert.equal(addItem(log, r.id, { name: "Car", value: "lots" }).ok, false);
  assert.equal(addItem(log, "nope", { name: "Car", value: "1" }).ok, false);
});

test("parseMoney", () => {
  assert.equal(parseMoney("1,234.56"), 123456);
  assert.equal(parseMoney("$ 99"), 9900);
  assert.equal(parseMoney("0.5"), 50);
  assert.equal(parseMoney(""), 0);
  assert.equal(parseMoney("-5"), null);
  assert.equal(parseMoney("1.234"), null);
  assert.equal(parseMoney("1e9"), null);
});

test("saved only to local storage, survives reload, no photo data stored", () => {
  const s = memStorage();
  const log = emptyLog();
  const r = addRoom(log, "Living room").room;
  addItem(log, r.id, { name: "Sofa", description: "Soaked", value: "450", photo: true });
  assert.ok(saveLog(log, s));
  assert.deepEqual([...s._m.keys()], [LOG_KEY]);
  const back = loadLog(s);
  assert.equal(back.rooms[0].items[0].name, "Sofa");
  assert.equal(back.rooms[0].items[0].photo, true);
  assert.deepEqual(Object.keys(back.rooms[0].items[0]).sort(), ["cents", "description", "id", "name", "photo"]);
  assert.doesNotMatch(s.getItem(LOG_KEY), /data:image|blob:/);
});

test("sanitize drops junk and photo blobs from tampered storage", () => {
  const log = sanitizeLog({ rooms: [{ name: "Den", items: [{ name: "TV", cents: 100, photo: "data:image/png;base64,AAAA", image: "x" }, { name: "" }] }, { name: "" }, 5] });
  assert.equal(log.rooms.length, 1);
  assert.deepEqual(log.rooms[0].items.map((i) => [i.name, i.photo, i.image]), [["TV", false, undefined]]);
  assert.deepEqual(loadLog({ getItem: () => "{bad json" }), emptyLog());
});

test("claim dates and county are remembered on the device", () => {
  const s = memStorage();
  saveClaimDates({ dateOfLoss: "2026-10-09", dateReported: "2026-10-12", bogus: "x", proofOfLossDate: "not a date" }, s);
  assert.deepEqual(loadClaimDates(s), { dateOfLoss: "2026-10-09", dateReported: "2026-10-12" });
  assert.equal(JSON.parse(s.getItem(CLAIM_KEY)).bogus, undefined);
  assert.equal(saveCounty("111", s), true);
  assert.equal(savedCounty(s).name, "St. Lucie");
  assert.equal(saveCounty("999", s), false);
  assert.equal(s.getItem(COUNTY_KEY), "111");
});

test("all 67 Florida counties, unique 3-digit FIPS", () => {
  assert.equal(COUNTIES.length, 67);
  assert.equal(new Set(COUNTIES.map((c) => c.fips)).size, 67);
  assert.equal(new Set(COUNTIES.map((c) => c.name)).size, 67);
  for (const c of COUNTIES) assert.match(c.fips, /^\d{3}$/);
  const by = Object.fromEntries(COUNTIES.map((c) => [c.name, c.fips]));
  assert.equal(by["Miami-Dade"], "086");
  assert.equal(by["St. Lucie"], "111");
  assert.equal(by["Volusia"], "127");
  assert.equal(by["Washington"], "133");
  assert.equal(by["Dade"], undefined);
});
