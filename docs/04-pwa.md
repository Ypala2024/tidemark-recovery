# 4. Installable on phones (PWA)

**Installable on Android/Chrome:** served over HTTPS; a web app manifest with `name`, `short_name`, `start_url`, `display: standalone`, `icons` (192 and 512 px PNG, plus a maskable icon); Chrome shows an install prompt or "Install app" in the menu.

**iPhone/Safari:** no install prompt. The user taps Share → **Add to Home Screen**. Safari reads `apple-touch-icon` (180 px) and the manifest; add `<meta name="apple-mobile-web-app-capable">` equivalents via `display: standalone`.

**Offline:** a service worker precaches the app shell (HTML, CSS, JS, icons) and serves an offline page. Live data (FEMA, NWS) uses network-first with a cached fallback marked "last updated". **Never cache `/api/agents/*` or auth responses.**

**Native wrapper (Capacitor) is only needed** for App Store listing, push notifications on older iOS, or deep device APIs. We don't need it.

**Most common mistake:** icons listed in the manifest that don't exist or are the wrong size, so the app silently isn't installable.

Sources: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps · https://web.dev/learn/pwa/installation · https://developer.mozilla.org/en-US/docs/Web/Manifest (retrieved 13 Dec 2026)
