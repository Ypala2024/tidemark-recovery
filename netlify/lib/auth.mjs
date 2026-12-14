// Server-side super_admin check for every agent function (supabase-auth skill, Ines R2).
// Nothing is cached: a demoted user loses access on their next request.
// Each Supabase call times out (N5) and fails closed with 503.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * @param {Request} req
 * @param {{url:string, key:string, fetchImpl?:typeof fetch, timeoutMs?:number}} opts
 * @returns {Promise<{ok:true, user:{id:string,email?:string}} | {ok:false, status:number, error:string}>}
 */
export const SUPABASE_TIMEOUT_MS = 8000;

export async function requireSuperAdmin(req, { url, key, fetchImpl = fetch, timeoutMs = SUPABASE_TIMEOUT_MS }) {
  if (!url || !key) return { ok: false, status: 503, error: "Login is not set up on the server." };
  const auth = req.headers.get("authorization") || "";
  const m = auth.match(/^Bearer ([A-Za-z0-9._~+/=-]{20,4096})$/);
  if (!m) return { ok: false, status: 401, error: "Sign in first." };
  const headers = { apikey: key, Authorization: `Bearer ${m[1]}` };
  const base = url.replace(/\/+$/, "");
  let user;
  try {
    const u = await fetchImpl(`${base}/auth/v1/user`, { headers, signal: AbortSignal.timeout(timeoutMs) });
    if (!u.ok) return { ok: false, status: 401, error: "Your session has expired. Sign in again." };
    user = await u.json();
  } catch {
    return { ok: false, status: 503, error: "Couldn't reach the login service." };
  }
  if (!user || typeof user.id !== "string" || !UUID.test(user.id)) return { ok: false, status: 401, error: "Sign in first." };
  try {
    const r = await fetchImpl(`${base}/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=role`, { headers, signal: AbortSignal.timeout(timeoutMs) });
    const rows = r.ok ? await r.json() : [];
    if (Array.isArray(rows) && rows.length === 1 && rows[0]?.role === "super_admin") return { ok: true, user: { id: user.id, email: user.email } };
  } catch {
    return { ok: false, status: 503, error: "Couldn't reach the login service." };
  }
  return { ok: false, status: 403, error: "This account is not allowed to use the Agents page." };
}
