---
name: pwa-essentials
description: Rules that keep Tidemark Recovery installable and useful offline. Use when touching the manifest, icons, service worker or install help.
---

# pwa-essentials

- `public/manifest.webmanifest`: name, short_name, start_url `/`, display `standalone`, theme/background colours, icons 192, 512 and maskable 512 (files must exist).
- `apple-touch-icon` 180 px linked in every page head.
- `public/sw.js`: precache shell list; bump `CACHE` version on every release; navigation requests network-first with `/offline.html` fallback; `/api/fema` and `/api/alerts` network-first with cache fallback; **never cache** `/api/agent*`, `/api/config` or Supabase calls.
- Install help: Android "Install app"; iPhone "Share → Add to Home Screen".
