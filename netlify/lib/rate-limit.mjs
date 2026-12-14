// In-memory per-user rate limit. Per function instance and reset on cold start:
// a speed bump, not a guarantee. The Anthropic spend limit is the hard ceiling (Ines R7).

export function createLimiter(rules) {
  const hits = new Map(); // key -> timestamps
  return {
    /** @returns {{ok:true} | {ok:false, retryAfter:number}} */
    take(key, now = Date.now()) {
      const longest = Math.max(...rules.map((r) => r.windowMs));
      const list = (hits.get(key) || []).filter((t) => now - t < longest);
      for (const r of rules) {
        const inWindow = list.filter((t) => now - t < r.windowMs);
        if (inWindow.length >= r.max) {
          hits.set(key, list);
          return { ok: false, retryAfter: Math.ceil((inWindow[0] + r.windowMs - now) / 1000) };
        }
      }
      list.push(now);
      hits.set(key, list);
      return { ok: true };
    },
  };
}

export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
