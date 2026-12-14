# 1. Use case: after the storm

**One sentence:** Tidemark Recovery tells a Florida homeowner, the day after a storm, whether FEMA help is open in their county, which deadlines are now running on their insurance claim, and gives them one place to log the damage room by room.

## Who it is for
- **Primary:** Florida homeowners and renters in a county hit by a hurricane, tropical storm or flood (persona: *Denise Morales*, 58, Port St. Lucie, from the original Tidemark research in `01_problem_aware_avatar`).
- **Secondary:** adult children helping parents after a storm; community volunteers; small landlords.

## The pain (why this matters)
1. People don't know if FEMA Individual Assistance is even available in their county, or the last day to apply.
2. Florida shortened the time to report a property claim. Missing it bars the claim completely.
3. Damage records end up scattered across phone photos, receipts and texts. Insurers deny or underpay when proof is missing.

## Florida claim deadlines the app computes (primary sources)
| Rule | What it says | Source |
|---|---|---|
| Notice of claim | A claim or reopened claim is **barred unless notice is given within 1 year after the date of loss**. | Fla. Stat. §627.70132(2) |
| Supplemental claim | Barred unless notice given **within 18 months after the date of loss**. | §627.70132(2) |
| Date of loss for storms | The date the hurricane made landfall, or the weather event is verified by NOAA. | §627.70132(3) |
| Insurer acknowledges | Within **7 calendar days** of receiving a claim communication. | §627.70131(1)(a) |
| Insurer starts investigating | Within **7 days** after receiving proof-of-loss; physical inspection within **30 days**. | §627.70131(3)(a)-(b) |
| Insurer pays or denies | Within **60 days** after notice of the claim, with a written explanation. Late payment bears interest. | §627.70131(7)(a) |
| Insurer's estimate | Copy to the policyholder within **7 days** after the adjuster generates it. | §627.70131(3)(e) |
| FEMA Individual Assistance | Last day to apply = `lastIAFilingDate` on the declaration record. | OpenFEMA DDS v2 |

Sources (retrieved 13 Dec 2026):
- https://www.flsenate.gov/Laws/Statutes/2025/627.70132
- https://www.flsenate.gov/Laws/Statutes/2025/627.70131
- https://www.fema.gov/openfema-data-page/disaster-declarations-summaries-v2

**Rule for the app:** these are information, not legal advice. Every deadline shows its statute and a "check your policy and ask a licensed professional" note. The statute year shown is the latest published (2025 Florida Statutes).

## What "after" looks like
Denise opens the app, picks St. Lucie County, and sees: *"FEMA help: not declared for your county"* or *"Open: apply by 25 Jan 2027"*, today's NWS alerts, her claim clock (*"Report your claim by one year after landfall · your insurer must pay or deny within 60 days of your notice"*), and a damage log she fills room by room and prints as a PDF for the adjuster.
