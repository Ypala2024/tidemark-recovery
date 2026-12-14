// Small helpers shared by the functions.

export function env(name) {
  // Netlify.env is available in deployed functions; process.env works locally and in tests.
  try {
    if (globalThis.Netlify?.env?.get) {
      const v = globalThis.Netlify.env.get(name);
      if (v !== undefined) return v;
    }
  } catch {
    /* fall through */
  }
  return process.env[name];
}

export function json(status, body, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "x-content-type-options": "nosniff", ...headers },
  });
}

export const NO_STORE = { "cache-control": "no-store" };

/** Agents run only when AGENTS_ENABLED is exactly "true" (decision D10). */
export function agentsEnabled() {
  return env("AGENTS_ENABLED") === "true";
}

export function agentsOff() {
  return json(503, { error: "The Agents page is switched off (AGENTS_ENABLED is not \"true\")." }, NO_STORE);
}

/** Read a JSON body with a byte cap. Returns {ok, data} or {ok:false, response}. */
export async function readJson(req, maxBytes) {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxBytes) return { ok: false, response: json(413, { error: "Request is too large." }, NO_STORE) };
  let text;
  try {
    text = await req.text();
  } catch {
    return { ok: false, response: json(400, { error: "Could not read the request." }, NO_STORE) };
  }
  if (Buffer.byteLength(text, "utf8") > maxBytes) return { ok: false, response: json(413, { error: "Request is too large." }, NO_STORE) };
  try {
    return { ok: true, data: JSON.parse(text) };
  } catch {
    return { ok: false, response: json(400, { error: "Request body must be JSON." }, NO_STORE) };
  }
}

/** One structured audit line. Never pass tokens, headers or prompt text here. */
export function audit(event, fields) {
  console.log(JSON.stringify({ t: new Date().toISOString(), event, ...fields }));
}
