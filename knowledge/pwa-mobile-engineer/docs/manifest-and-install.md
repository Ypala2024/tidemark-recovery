# Manifest and installability
Source: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable · https://web.dev/learn/pwa/installation · Retrieved: 13 Dec 2026

- Chromium browsers need: HTTPS, a manifest with `name` or `short_name`, `start_url`, `display` (standalone/fullscreen/minimal-ui), and icons including 192 px and 512 px.
- iOS Safari installs via Share → Add to Home Screen; uses `apple-touch-icon`.
- A maskable icon (`"purpose": "maskable"`) avoids white borders on Android.
