import test from "node:test";
import assert from "node:assert/strict";
import { requireSuperAdmin } from "../../netlify/lib/auth.mjs";

const UID = "0b8f8a3e-1111-4c4c-8d8d-123456789abc";
const TOKEN = "header.payloadpayloadpayload.signature";
const req = (auth) => new Request("https://x/api/agents", { headers: auth ? { authorization: auth } : {} });
const fake = ({ userOk = true, role = "super_admin", id = UID, rows } = {}) => {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, headers: init.headers });
    if (url.endsWith("/auth/v1/user")) return userOk ? Response.json({ id, email: "o@example.org" }) : new Response("{}", { status: 401 });
    return Response.json(rows ?? [{ role }]);
  };
  fn.calls = calls;
  return fn;
};
const opts = (fetchImpl) => ({ url: "https://proj.supabase.co", key: "pk-test", fetchImpl });

test("no or malformed Authorization -> 401 without calling Supabase", async () => {
  for (const a of [null, "Basic abc", "Bearer ", "Bearer short", "bearer " + TOKEN, "Bearer " + TOKEN + " extra"]) {
    const f = fake();
    const r = await requireSuperAdmin(req(a), opts(f));
    assert.equal(r.status, 401, String(a));
    assert.equal(f.calls.length, 0);
  }
});

test("invalid token -> 401", async () => {
  assert.equal((await requireSuperAdmin(req("Bearer " + TOKEN), opts(fake({ userOk: false })))).status, 401);
});

test("ordinary user -> 403; missing profile -> 403; odd rows -> 403", async () => {
  assert.equal((await requireSuperAdmin(req("Bearer " + TOKEN), opts(fake({ role: "user" })))).status, 403);
  assert.equal((await requireSuperAdmin(req("Bearer " + TOKEN), opts(fake({ rows: [] })))).status, 403);
  assert.equal((await requireSuperAdmin(req("Bearer " + TOKEN), opts(fake({ rows: [{ role: "super_admin" }, { role: "super_admin" }] })))).status, 403);
  assert.equal((await requireSuperAdmin(req("Bearer " + TOKEN), opts(fake({ role: "Super_Admin" })))).status, 403);
});

test("super_admin -> ok; sends apikey + bearer; profile query uses the verified user id", async () => {
  const f = fake();
  const r = await requireSuperAdmin(req("Bearer " + TOKEN), opts(f));
  assert.equal(r.ok, true);
  assert.equal(r.user.id, UID);
  assert.equal(f.calls[0].url, "https://proj.supabase.co/auth/v1/user");
  assert.equal(f.calls[0].headers.apikey, "pk-test");
  assert.equal(f.calls[0].headers.Authorization, "Bearer " + TOKEN);
  assert.equal(f.calls[1].url, `https://proj.supabase.co/rest/v1/profiles?id=eq.${UID}&select=role`);
});

test("weird user id from the auth server is refused (no query injection)", async () => {
  assert.equal((await requireSuperAdmin(req("Bearer " + TOKEN), opts(fake({ id: "x&select=*" })))).status, 401);
});

test("not configured -> 503; network failure -> 503", async () => {
  assert.equal((await requireSuperAdmin(req("Bearer " + TOKEN), { url: "", key: "", fetchImpl: fake() })).status, 503);
  assert.equal((await requireSuperAdmin(req("Bearer " + TOKEN), opts(async () => { throw new Error("down"); }))).status, 503);
});
