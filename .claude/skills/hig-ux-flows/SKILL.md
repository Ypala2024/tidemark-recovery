---
name: hig-ux-flows
description: Customer-journey and micro-interaction rules (Apple HIG) for Tidemark Recovery. Use when designing screens, states and microcopy.
---

# hig-ux-flows

- Journey: **Where are you?** (county) → **Is help open?** (FEMA) → **What's the weather doing?** (NWS) → **Your claim clock** (deadlines) → **Log your damage** → **Print for your adjuster**.
- One primary action per screen; tab bar at the bottom on phones.
- States: loading skeleton, empty ("No active alerts for St. Lucie right now. That's good news."), error ("Couldn't reach FEMA. Showing what we saved at 9:14 AM.").
- Micro-interactions (inspired by 21st.dev / reactbits.dev patterns, built in plain CSS): check-mark pop when a room is saved, count-up on days remaining, gentle pulse on deadlines ≤ 30 days.
- Microcopy: second person, plain words, no jargon ("report your claim", not "tender notice").
