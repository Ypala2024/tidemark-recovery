# Agent interview 3: florida-claims-expert (Celeste)

Date: 2026-12-14

**Owner's question:** "A hurricane made landfall on October 9, 2026 and I reported my claim on October 12. List every deadline the app should show me, with the exact date, the statute, and the wording you want on screen."

---

## Sources used

- Skill: `.claude/skills/florida-claim-deadlines/SKILL.md` (the rule table, calendar-month maths with clamping, status rules, statute year, disclaimer)
- Skill: `.claude/skills/openfema-api/SKILL.md` (FEMA individual-help rule)
- `docs/01-use-case.md` (statute table with primary-source links, retrieved 13 Dec 2026)
- `docs/02-openfema-api.md`, `docs/decisions.md` (D4: deadlines are information, each shows its statute)
- `knowledge/florida-claims-expert/README.md` and `knowledge/florida-claims-expert/examples/deadlines.mjs` (this exact scenario)

**Limits, stated plainly:**
- My tools can't list folders. I couldn't find any files in `knowledge/florida-claims-expert/docs/` beyond the README, so if notes exist there, I haven't read them.
- I tried to re-check the statute text at flsenate.gov, but that site is blocked in this session (it has to be allowed in the network settings first). Every rule below therefore comes from the skill and `docs/01-use-case.md`, not from a fresh reading of the statute.
- The skill says "2025 Florida Statutes (latest published at research time)". By December 2026 the 2026 edition may be out. I have **not** checked whether 627.70131 or 627.70132 changed. Someone should check before release.

## Inputs

| Input | Value | Note |
|---|---|---|
| Date of loss | **9 Oct 2026** | For a hurricane, the date of loss is the landfall date, or the date NOAA verifies the event. §627.70132(3), 2025 Fla. Stat. |
| Date reported (notice to insurer) | **12 Oct 2026** | The skill uses this as the start date for the insurer's duties. |
| Proof-of-loss received by insurer | **unknown** | The app doesn't have this date yet. |
| Today | 14 Dec 2026 | Status rule: date before today = "passed"; 30 days away or less = "soon"; otherwise "upcoming". |

## 1. Deadlines and the maths behind them

Method (from the skill): month-based deadlines use calendar months. Keep the same day number; if the target month is too short, use its last day ("clamp"). Day-based deadlines count calendar days. For this case no clamping is needed, because the 9th exists in every month.

| # | Key | Deadline | Whose | Maths | Date | Statute (2025 Fla. Stat.) | Status on 14 Dec 2026 |
|---|---|---|---|---|---|---|---|
| 1 | notice (initial claim) | Report your claim within 1 year of the date of loss | Homeowner | 9 Oct 2026 + 12 calendar months = 9 Oct 2027 (day 9 exists, no clamp) | **9 Oct 2027** | §627.70132(2) | **Done.** The claim was reported on 12 Oct 2026, 3 days after the loss and well inside the window. The window itself is still open (299 days left), so by the skill's rule alone it would show "upcoming". See the note below. |
| 2 | notice (reopened claim) | Reopen a claim within 1 year of the date of loss | Homeowner | Same 1-year rule, same calculation | **9 Oct 2027** | §627.70132(2) | **Upcoming** (299 days left) |
| 3 | supplemental | Supplemental claim within 18 months of the date of loss | Homeowner | 9 Oct 2026 + 18 calendar months: Oct 2026 + 18 = Apr 2028, day 9 exists, no clamp | **9 Apr 2028** | §627.70132(2) | **Upcoming** (482 days left) |
| 4 | ack | Insurer acknowledges your claim within 7 calendar days | Insurer | 12 Oct 2026 + 7 days = 19 Oct 2026 | **19 Oct 2026** | §627.70131(1)(a) | **Passed** (56 days ago) |
| 5 | investigate | Insurer begins its investigation within 7 days of receiving proof-of-loss | Insurer | proof-of-loss date + 7 days | **Unknown, waiting for the proof-of-loss date** | §627.70131(3)(a) | **Waiting on a date** |
| 6 | inspect | Insurer does a physical inspection within 30 days of receiving proof-of-loss | Insurer | proof-of-loss date + 30 days | **Unknown, waiting for the proof-of-loss date** | §627.70131(3)(b) | **Waiting on a date** |
| 7 | payDeny | Insurer pays or denies within 60 days of your notice | Insurer | 12 Oct 2026 + 60 days: 19 days to 31 Oct (19), + 30 days of Nov (49), + 11 days into Dec (60) = 11 Dec 2026 | **11 Dec 2026** | §627.70131(7)(a) | **Passed** (3 days ago) |
| 8 | fema | FEMA individual help: last day to apply | Homeowner | `lastIAFilingDate` on **the user's county row** of the declaration | **Depends on your county** | OpenFEMA, Disaster Declarations Summaries v2 (not a statute) | **Not known.** Nothing in my knowledge ties a FEMA declaration to a 9 Oct 2026 hurricane. The DR-4957-FL sample in `docs/02-openfema-api.md` is a different event (flooding that began 16 Nov 2026), so don't use it for this case. |

Checks on the day counts: 14 Dec 2026 to 9 Oct 2027 is 299 days. 14 Dec 2026 to 9 Apr 2028 is 482 days (2028 is a leap year, so February has 29 days). 19 Oct 2026 to 14 Dec 2026 is 56 days. 11 Dec 2026 to 14 Dec 2026 is 3 days. The four dates in rows 1, 3, 4 and 7 match what `knowledge/florida-claims-expert/examples/deadlines.mjs` produces for this scenario.

### Notes for the app (please read before building)

1. **A deadline the homeowner already met.** The skill's statuses are only "passed", "soon" and "upcoming". If the user has entered a report date, row 1 should not say "upcoming", because that suggests they still need to act. I recommend a fourth status, **"done"**: "You reported on 12 Oct 2026." This goes beyond the current skill, so the orchestrator should ask the agent-builder (Juno) whether to add it.
2. **Insurer dates that have passed.** Rows 4 and 7 are the insurer's duties. A passed date does **not** mean the homeowner lost anything, and the app must not say or suggest that the insurer broke the law or owes money. The screen should only say the date has passed and suggest asking the insurer in writing.
3. **The 60-day date may not be firm.** The skill and `docs/01-use-case.md` give 60 days after notice, and the use-case doc adds that late payment bears interest. From memory, and **not confirmed in my knowledge folder**, I believe §627.70131(7)(a) also has exceptions, for example factors beyond the insurer's control. The on-screen wording below therefore says "must pay or deny" with no promise of what happens next. A human should check this against the statute text.
4. **Start date for the insurer clocks.** The skill counts from `dateReported`. The statute is worded around when the insurer *receives* the notice or communication. If the user reported by mail, the insurer's receipt date may be later. Label the input field "Date you reported your claim to your insurer".
5. **Unknown start dates (rows 5 and 6).** Don't compute a date and don't show a status colour. Show the rule, a "Waiting on a date" label, and a button: "Add the date your insurer got your proof-of-loss". Once that date is entered, compute +7 and +30 calendar days.
6. **Insurer's estimate (optional extra).** `docs/01-use-case.md` lists §627.70131(3)(e): the insurer sends a copy of its estimate within 7 days after the adjuster generates it. It is **not** in the skill table, and the app can't know the start date, so either leave it out or show it as "Waiting on a date" like rows 5 and 6. The orchestrator should decide whether the skill should include it.
7. **FEMA.** Follow the openfema-api skill. Individual help counts as open only if `ihProgramDeclared` or `iaProgramDeclared` is true **on this county's row** and `lastIAFilingDate` is today or later (or null). Show that date only when it comes from a real record. Otherwise show the "depends on your county" text.
8. **Date format.** Use `9 Oct 2027`, the style already used in `docs/01-use-case.md` ("apply by 25 Jan 2027"). Each deadline shows the statute label "2025 Florida Statutes".

## 2. On-screen wording

Statute label on every claim deadline: **"2025 Florida Statutes"**, shown together with the section, for example "§627.70132(2), 2025 Florida Statutes".

| # | Short title | Date line | One-line explanation | Statute label | Status chip |
|---|---|---|---|---|---|
| 1 | Report your claim | By 9 Oct 2027 | You must report a storm claim to your insurer within 1 year of the date of loss. You reported on 12 Oct 2026. | §627.70132(2), 2025 Florida Statutes | Done |
| 2 | Reopen a claim | By 9 Oct 2027 | If you need to reopen a closed claim, report it within 1 year of the date of loss. | §627.70132(2), 2025 Florida Statutes | Upcoming |
| 3 | Supplemental claim | By 9 Apr 2028 | If you find more damage from this storm, report a supplemental claim within 18 months of the date of loss. | §627.70132(2), 2025 Florida Statutes | Upcoming |
| 4 | Your insurer must answer | By 19 Oct 2026 | Your insurer must acknowledge your claim within 7 days of getting it. This date has passed. If you haven't heard back, ask your insurer in writing. | §627.70131(1)(a), 2025 Florida Statutes | Passed |
| 5 | Insurer starts investigating | Waiting on a date | Your insurer must begin investigating within 7 days of getting your proof-of-loss. Add that date to see the deadline. | §627.70131(3)(a), 2025 Florida Statutes | Waiting on a date |
| 6 | Insurer inspects your home | Waiting on a date | Your insurer must do a physical inspection within 30 days of getting your proof-of-loss. Add that date to see the deadline. | §627.70131(3)(b), 2025 Florida Statutes | Waiting on a date |
| 7 | Insurer pays or denies | By 11 Dec 2026 | Your insurer must pay or deny your claim, in writing, within 60 days of your notice. This date has passed. If you haven't heard back, ask your insurer in writing. | §627.70131(7)(a), 2025 Florida Statutes | Passed |
| 8 | FEMA help | Depends on your county | Whether FEMA help is open, and the last day to apply, depends on your county's disaster declaration. Pick your county to check. | Source: FEMA OpenFEMA, Disaster Declarations Summaries v2 | Not known yet |

Header line above the list (a short version of the date-of-loss rule):
> **Date of loss: 9 Oct 2026** (hurricane landfall). For storms, the date of loss is the landfall date or the date NOAA verifies the event. §627.70132(3), 2025 Florida Statutes.

If FEMA help is open for the user's county, replace row 8 with:
> **FEMA help** · Apply by `<lastIAFilingDate>` · FEMA help is open for your county. Apply at disasterassistance.gov. · Source: FEMA OpenFEMA, Disaster Declarations Summaries v2. This product uses the FEMA OpenFEMA API but is not endorsed by FEMA.

If FEMA help is open but FEMA hasn't set a last day yet (`lastIAFilingDate` is null), the date line reads: "Last day not set by FEMA yet".

**Required disclaimer, verbatim from the skill, on every screen with deadlines:**

> *General information, not legal advice. Your policy may have other deadlines. Talk to your insurer or a licensed professional.*

## Hand-off

Return to the orchestrator (Marlowe). Suggested next: **Wren (ux-designer-apple-hig)** to fit this wording into the claim-clock screen, **Otto (qa-engineer)** to add tests for these exact dates (9 Oct 2027, 9 Apr 2028, 19 Oct 2026, 11 Dec 2026, plus a clamping case such as 31 Aug + 18 months = 29 Feb 2028), and **Juno (agent-builder)** to decide on the "done" status and the §627.70131(3)(e) row in the skill. Before release, someone needs to check the 2026 Florida Statutes text with flsenate.gov allowed.

This is general information, not legal advice. Check your policy and talk to a licensed professional.
