---
name: florida-claim-deadlines
description: The Florida property-claim deadlines Tidemark Recovery computes, with statute citations and required disclaimer. Use whenever a date, deadline or insurance wording is shown or tested.
---

# florida-claim-deadlines

Code: `public/js/deadlines.js`. Tests: `tests/unit/deadlines.test.mjs` (must pass for any change, decision D11).

| Key | Rule | Computed from | Cite |
|---|---|---|---|
| notice | Report claim within **1 year** of date of loss | dateOfLoss + 1 year | §627.70132(2) |
| reopen | Reopen a claim within **1 year** of date of loss | dateOfLoss + 1 year | §627.70132(2) |
| supplemental | Supplemental claim within **18 months** | dateOfLoss + 18 months | §627.70132(2) |
| ack | Insurer acknowledges within **7 calendar days** | dateReported + 7 days | §627.70131(1)(a) |
| investigate | Insurer begins investigation within **7 days** of proof-of-loss | proofOfLossDate + 7 days | §627.70131(3)(a) |
| inspect | Physical inspection within **30 days** of proof-of-loss | proofOfLossDate + 30 days | §627.70131(3)(b) |
| estimate | Insurer sends its detailed estimate within **7 days** after the adjuster writes it | estimateDate + 7 days | §627.70131(3)(e) |
| payDeny | Insurer pays or denies within **60 days** of notice | dateReported + 60 days | §627.70131(7)(a) |
| fema | FEMA individual assistance application | lastIAFilingDate | OpenFEMA |

- Date of loss for storms = landfall date or the date NOAA verifies the event (§627.70132(3)).
- Add months with calendar maths (clamp to last day of month), not 30-day approximations.
- Status: **done** = the homeowner reported on or before the notice deadline (shows "You reported on <date>."); **waiting** ("Waiting on a date") = the start date isn't known yet: no date, no colour, a button to add it; otherwise past = "passed", ≤ 30 days (today included) = "soon", else "upcoming".
- Passed insurer deadlines say only: "This date has passed. If you haven't heard back, ask your insurer in writing." Never suggest the insurer broke the law or owes money.
- Must-pass dates: landfall 9 Oct 2026, reported 12 Oct 2026 → 9 Oct 2027, 9 Apr 2028, 19 Oct 2026, 11 Dec 2026; 31 Aug 2026 + 18 months = 29 Feb 2028.
- Date format on screen: `9 Oct 2027`.
- Statutes year shown: **2025 Florida Statutes** (latest published at research time).
- Disclaimer on every screen with deadlines: *"General information, not legal advice. Your policy may have other deadlines. Talk to your insurer or a licensed professional."*
