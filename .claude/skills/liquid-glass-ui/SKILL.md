---
name: liquid-glass-ui
description: Tidemark Recovery's Apple-style liquid-glass visual system. Use for any styling.
---

# liquid-glass-ui

- Background: deep storm gradient (navy #0b1f33 → teal #0f4c5c) with soft light blobs.
- Glass panel: `background: rgba(255,255,255,.12)` dark / `rgba(255,255,255,.72)` light; `backdrop-filter: blur(20px) saturate(160%)`; 1 px inner highlight border; radius 22 px.
- Text on glass must reach 4.5:1; if not, raise panel opacity.
- Type: system-ui / -apple-system stack; sizes 34/22/17/15 px; weights 700/600/400.
- Accent: storm teal #2bb3b1; status: open #34c759, soon #ff9f0a, passed #ff453a.
- `@media (prefers-reduced-transparency: reduce)` → solid panels; `prefers-reduced-motion` → no animation.
- Touch targets ≥ 44 px; focus ring 3 px accent.
