// Server-side super_admin check with an injectable fetch (tested with a fake).
export async function requireSuperAdmin(req, { url, key, fetchImpl = fetch }) {
  const auth = req.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return { ok: false, status: 401 };
  const h = { apikey: key, Authorization: auth };
  const u = await fetchImpl(`${url}/auth/v1/user`, { headers: h });
  if (!u.ok) return { ok: false, status: 401 };
  const user = await u.json();
  const r = await fetchImpl(`${url}/rest/v1/profiles?id=eq.${user.id}&select=role`, { headers: h });
  const rows = r.ok ? await r.json() : [];
  return rows[0]?.role === "super_admin" ? { ok: true, user } : { ok: false, status: 403 };
}
const fake = async u => new Response(JSON.stringify(u.includes("/auth/") ? { id: "abc" } : [{ role: "super_admin" }]));
console.log(await requireSuperAdmin(new Request("https://x", { headers: { authorization: "Bearer t" } }), { url: "https://s", key: "k", fetchImpl: fake }));
