# Service worker basics
Source: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers · Retrieved: 13 Dec 2026

- Register from the page: `navigator.serviceWorker.register('/sw.js')`.
- `install` → `caches.open(v).addAll(shell)`; `activate` → delete old caches; `fetch` → respond from cache or network.
- Scope is the folder the worker is served from, so serve `sw.js` at the root.
