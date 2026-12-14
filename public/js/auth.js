// Supabase Auth in the browser (supabase-auth skill). Agents may NOT edit this file (decision D10).
// Uses only the public URL + publishable key from /api/config. Never a secret key.

let clientPromise = null;

export function getClient() {
  if (!clientPromise) {
    clientPromise = (async () => {
      if (!globalThis.supabase?.createClient) throw new Error("The login library didn't load. Check your connection and reload the page.");
      let res;
      try {
        res = await fetch("/api/config", { cache: "no-store", headers: { accept: "application/json" } });
      } catch {
        throw new Error("Couldn't reach the server to set up login.");
      }
      const cfg = await res.json().catch(() => ({}));
      if (!res.ok || !cfg.SUPABASE_URL || !cfg.SUPABASE_PUBLISHABLE_KEY) throw new Error(cfg.error || "Login isn't set up yet.");
      return globalThis.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
      });
    })();
    clientPromise.catch(() => { clientPromise = null; });
  }
  return clientPromise;
}

const back = () => `${location.origin}/agents.html`;

export async function signIn(email, password) {
  const sb = await getClient();
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(friendly(error));
  return data.session;
}

export async function signUp(email, password) {
  const sb = await getClient();
  const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: back() } });
  if (error) throw new Error(friendly(error));
  return data;
}

export async function forgotPassword(email) {
  const sb = await getClient();
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: back() });
  if (error) throw new Error(friendly(error));
}

export async function updatePassword(password) {
  const sb = await getClient();
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw new Error(friendly(error));
}

export async function continueWithGoogle() {
  const sb = await getClient();
  const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: back() } });
  if (error) throw new Error(friendly(error));
}

export async function signOut() {
  const sb = await getClient();
  await sb.auth.signOut();
}

export async function currentSession() {
  const sb = await getClient();
  const { data } = await sb.auth.getSession();
  return data.session || null;
}

export async function onAuthChange(cb) {
  const sb = await getClient();
  sb.auth.onAuthStateChange((event, session) => cb(event, session));
}

/** fetch() with the user's access token, for /api/agent* calls only. */
export async function authedFetch(url, init = {}) {
  const session = await currentSession();
  if (!session) throw Object.assign(new Error("Sign in first."), { status: 401 });
  return fetch(url, {
    ...init,
    cache: "no-store",
    headers: { ...(init.headers || {}), authorization: `Bearer ${session.access_token}`, accept: "application/json" },
  });
}

function friendly(error) {
  const m = String(error?.message || "");
  if (/invalid login credentials/i.test(m)) return "That email and password don't match.";
  if (/email not confirmed/i.test(m)) return "Confirm your email first: check your inbox for the link.";
  if (/password should be at least/i.test(m)) return "Use a password with at least 8 characters.";
  if (/rate limit/i.test(m)) return "Too many tries. Wait a minute and try again.";
  if (/provider is not enabled/i.test(m)) return "Google sign-in isn't turned on yet.";
  return m || "Something went wrong. Try again.";
}
