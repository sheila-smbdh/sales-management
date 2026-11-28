# Alert: closer short on live calls

**Type key:** `closer_calls_low` · **Role:** Closer · **Priority:** Medium · **Checked:** every weekday morning
**Code:** `alerts/closer-calls-low.mjs` · **Decided by:** Sheila, Nov 27, 2026

## Where the numbers come from

- **Live calls:** the EOD report's `eod.closer_day_final` table in the call-reviewer Supabase project (`rcpzrxuhzacakrlglxuv`), column `showed`, one row per closer per day. Counted from Close by code, with the closer's EOD answers and reviewer corrections applied. Read only, through the Management API. The Sheet's **Source** column links to this table in the Supabase table editor (https://supabase.com/dashboard/project/rcpzrxuhzacakrlglxuv/editor/171492?schema=eod), labeled "EOD data (Supabase eod.closer_day_final)" (Sheila, Nov 28, 2026).
- **Who is checked:** active closers on the 2M tracker roster (`/api/read/roster`, `role` closer, `status` active). Ramping closers (Oliver, Tyler), setters who also take calls (Quinn, Yobani) and anyone not on the roster (David Martin) are left out.
- Names: the EOD's full name is matched to the roster by first name and last initial (`Adam Larkins` → `Adam L`); `Jordan Zadrozny` → `Jay Z` is an alias in the script. The who key is the roster's `rep_id` (`adam-l`, `jay-z`).
- Weeks run Sunday to Saturday, like the Daily Sales Brief. Only days before the run date count.

Sheila first chose the brief's Calls per Closer card, then switched to live calls (Nov 27, 2026): the card counts calls booked on the calendar, no-shows included.

## When it fires

Either of these, for an active closer:
1. **Under 10 live calls in 3 of the last 4 finished weeks.**
2. **Under 10 live calls last week, and behind this week.** This week is pro-rated (Sheila, Nov 27, 2026): behind means fewer than 2 live calls per finished workday (Mon to Fri) this week. That's under 2 on Tuesday morning, 4 on Wednesday, 6 on Thursday, 8 on Friday. On Monday nothing of this week has finished, so this test doesn't run.

10 exactly is not under 10. Holiday weeks count like any other week (Sheila, Nov 27, 2026). If a short week was planned, Jay marks the row False alarm and notes why.

## One row per problem

| Situation on a weekday run | What happens |
|---|---|
| Fires, nothing open for this closer | New row: Status Open, First seen and Last seen = run date |
| Fires, already open | Same row: Last seen, Detail and the numbers updated; Still a problem? = "Yes, <date>" |
| Doesn't fire any more, open row | Cleared: Status Resolved, Resolved by "Cleared on its own", Date resolved = run date, Still a problem? says why (10+ last week, or on track this week) |
| Monday, red last week but not 3 of 4 | Row left as it is: this week can't be judged yet |
| Closer now ramping, or no longer an active closer | Cleared: "marked ramping" or "no longer an active closer" |
| Jay marked it Resolved or False alarm, and it still fires | New row, as for `closer_pace` |

## What Jay sees

**Detail** (wording: Sheila, Nov 28, 2026), for example:
> Under 10 live calls taken last week (only took 3 live calls, week of Nov 15) and behind this week: 4 live calls through Thu, Nov 26, where 10 a week needs 8 by now.

> Under 10 live calls taken in 3 of the last 4 weeks (week of Oct 25: 4, week of Nov 1: 8, week of Nov 8: 15, week of Nov 15: 9). This week so far: 9 live calls through Thu, Nov 26.

**Suggested action** (Sheila's wording):
> Check Omar's call volume this week. If it's also low:
> 1. Calendar priority may be too low: adjust Omar's calendar priority.
> 2. Availability slots may be too few: open up more slots for Omar this week.

## Dry run, November 2026

Every weekday from Mon Nov 2 to Fri Nov 27, each run carrying forward what the previous one left open:

| Run | New | Cleared |
|---|---|---|
| Mon Nov 2 | Adam L, Jay Z, Nick, Owen, VeJohn (all: 3 of 4 weeks under 10) | – |
| Mon Nov 16 | – | Adam L (12 last week) |
| Mon Nov 23 | – | Jay Z (12 last week), Owen (18 last week) |
| Tue Nov 24 | Omar (3 last week, behind this week) | – |

Open after Fri Nov 27: Nick and VeJohn (since Nov 2), Omar (since Nov 24). No other day changed anything.

## Sources

- call-reviewer Supabase `rcpzrxuhzacakrlglxuv`: `eod.closer_day_final` (`day`, `closer`, `showed`).
- 2M tracker read API: `/api/read/roster`.
