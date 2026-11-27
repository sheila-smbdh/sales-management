# Alert: closer off pace

**Type key:** `closer_pace` · **Role:** Closer · **Priority:** Medium · **Checked:** Monday and Wednesday, after the closer scorecards run
**Code:** `alerts/closer-pace.mjs` · **Decided by:** Sheila, Nov 27, 2026

## When it fires

A closer's cash collected month to date is **at or below 20% of their goal to date** on the Monday or Wednesday closer scorecard.

- **Cash only.** Closes show in the detail but don't trigger the alert.
- **Goal to date** is the scorecard's: the closer's month goal from `data/targets/<YYYY-MM>.json` in `sheila-smbdh/closer-scorecard`, spread across the month by that file's weekly split. It is not the 2M tracker's targets or curve. Only the actual cash comes from the 2M tracker (read API).
- The check runs the scorecard's own pace code (`src/metrics.mjs`) on the snapshot the scorecard run commits (`data/scorecard-<YYYY-MM-DD>.json`), so the numbers always match the card the closer saw. That includes Monday cards that stop at the last finished week.
- **It fires even when the cards didn't go out.** The run still calculates them and commits a snapshot with "not sent" in the commit message. The alert says so in the detail.
- The 1st-of-month (monthly) edition doesn't trigger it, and neither does a card that ends in week 1 (see below).

## One row per problem

| Situation on a Monday or Wednesday card | What happens |
|---|---|
| At or below 20%, nothing open for this closer | New row: Status Open, First seen and Last seen = card date |
| At or below 20%, already open | Same row: Last seen, Detail and the numbers updated; Still a problem? = "Yes, <date>" |
| Above 20%, open row | Cleared: Status Resolved, Resolved by "Cleared on its own", Date resolved = card date, Still a problem? = "Cleared <date>: at X% of goal to date" |
| First card of a new month, row still open from last month | Cleared: "month ended" (the new month starts at zero against a new goal) |
| Closer no longer on the scorecard (left the company) | Cleared: "no longer on the scorecard" |
| Jay marked it Resolved or False alarm, and the closer is still at or below 20% on the next card | New row (Sheila, Nov 27, 2026). Jay's row stays closed with his notes; the new one asks him to look again |

Jay's own Status (In progress, Resolved, False alarm) is never overwritten. A cleared row only changes Status when it is still Open or In progress.

## What Jay sees

**Detail**, for example:
> At 10% of goal to date on the Wednesday scorecard: $17,500 collected vs $170,107 expected through Tue, Nov 24 (month goal $275,000; 1 of 16 closes).

**Suggested action:**
> Find out why Nick is off pace, then DM Nick what you found so they know you read the scorecard.
> 1. Check Nick's pipeline on the Pipeline Review (Friday report). Is it small for this point in the month?
> 2. Healthy pipeline but not closing: help Nick push open deals to close.
> 3. Small pipeline: find out why. Low call volume? Not pulling enough from old pipeline? Re-engagements not converting, or not responding to them? A team-wide lead quality problem?

Each check in step 3 is planned as its own alert. When those exist, this suggested action will point to the ones already firing for the same closer.

## Week 1 is skipped

A card whose window ends inside the month's first scorecard week doesn't open alerts (Sheila, Nov 27, 2026). Early in the month nearly everyone is at $0. On Nov 9, 10 closers were at 0% of a small goal to date. Clearing last month's open alerts still happens on that card.

## Dry run, November 2026

The November cards run in order, each run carrying forward the alerts the previous one left open:

| Card | New | Still open | Cleared |
|---|---|---|---|
| Mon Nov 9 (through Sat Nov 7) | skipped: week 1 | – | – |
| Mon Nov 16 | Adam 0%, Nick 0%, Omar 10%, Oliver 0%, Yobani 0%, Quinn 0% | – | – |
| Wed Nov 18 | Solomon 19% | Adam, Nick, Oliver, Yobani, Quinn | Omar (33%) |
| Mon Nov 23 | – | Adam, Nick, Oliver, Quinn | Solomon (30%), Yobani (77%) |
| Wed Nov 25 (not sent) | – | Adam 12%, Nick 10%, Oliver 0% | Quinn (48%) |

## Sources

- `sheila-smbdh/closer-scorecard`: `data/scorecard-<date>.json` (snapshot), `data/targets/<YYYY-MM>.json` (goals and weekly split), `src/metrics.mjs` and `src/targets.mjs` (pace math), `docs/ROUTINE.md` (when cards go out).
- `zain-smbdh/smbdh-2m-tracker`: the read API that the scorecard pulls actual cash from (`/api/read/closers`).
