# Alert: closer short on calls

**Type key:** `closer_calls_low` · **Role:** Closer · **Priority:** Medium · **Checked:** every weekday, after the 8:02am ET Daily Sales Brief
**Code:** `alerts/closer-calls-low.mjs` · **Decided by:** Sheila, Nov 27, 2026

## Where the numbers come from

The **Calls per Closer** card in the Daily Sales Brief that Augustus posts every morning in #sales-leadership (`C0ALMSYHZB6`). The card is a reply in the brief's thread: the Augustus reply that starts "CALLS PER CLOSER". It's usually the last reply, but not always: people reply in the thread too (Sheila did on Nov 19).

The card is built by `zain-smbdh/growth-pacing` (`lib/brief/cro/sources.ts` `readWeeklyCalls`, `lib/brief/cro/model.ts`). Every alert about closer availability and call volume uses this repo and this brief.
- Calls **on the Calendly calendar** per closer, counted links only (direct and setter-booked), cancellations excluded.
- Weeks run Sunday to Saturday: the last four finished weeks plus this week. "This week" includes calls already booked for later in the week.
- A finished week is **red** under 15 calls (`WEEK_CALLS_MIN`). The brief wants 15 to 25 a week.
- Ramping closers are shown but never red, so they never trigger this alert.

The run reads the numbers out of the card's image link (`.../api/chart/card?t=weekly&p=<data>`), so the alert matches the card exactly.

## When it fires

Either of these, for a closer who isn't ramping:
1. **Red in 3 of the last 4 finished weeks** (Sheila, Nov 27, 2026: the same test as the brief's "under 15 in three of the last four weeks").
2. **Red last week, and under 15 on the calendar this week.** This one is only checked from **Thursday's brief on**. Earlier in the week the calendar isn't filled yet (on Mon Nov 23, Harry had 8 and Owen 14, and both were fine by Friday).

Holiday weeks count like any other week (Sheila, Nov 27, 2026). If a short week was planned, Jay marks the row False alarm and notes why.

## One row per problem

| Situation on a weekday brief | What happens |
|---|---|
| Fires, nothing open for this closer | New row: Status Open, First seen and Last seen = brief date |
| Fires, already open | Same row: Last seen, Detail and the numbers updated; Still a problem? = "Yes, <date>" |
| Doesn't fire any more, open row | Cleared: Status Resolved, Resolved by "Cleared on its own", Date resolved = brief date, Still a problem? says why (back to 15+ last week, or 15+ on the calendar this week) |
| Monday to Wednesday, red last week but not 3 of 4 | Row left as it is: this week can't be judged yet |
| Closer marked ramping on the card | Cleared: "marked ramping" |
| Closer no longer on the card | Cleared: "no longer on the Calls per Closer card" |
| Jay marked it Resolved or False alarm, and it still fires | New row, as for `closer_pace` |

## What Jay sees

**Detail**, for example:
> Under 15 last week (7, week of Nov 15) and 12 on the calendar this week. We want 15 to 25 a week. From the Daily Sales Brief, Fri, Nov 27.

> Under 15 calls in 3 of the last 4 weeks (Oct 25: 7, Nov 1: 5, Nov 8: 18, Nov 15: 12). This week so far: 10 on the calendar. We want 15 to 25 a week. From the Daily Sales Brief, Fri, Nov 27.

**Suggested action** (Sheila's wording):
> Check Omar's call volume this week. If it's also low:
> 1. Calendar priority may be too low: adjust Omar's calendar priority.
> 2. Availability slots may be too few: open up more slots for Omar this week.

**Who key:** the card's name without spaces (`JayZ`, `AdamL`). It isn't the closer-scorecard key (`Adam`), so the two alerts' keys don't line up yet.

## Dry run, November 2026

Briefs run in order, each run carrying forward the alerts the previous one left open (the card started Nov 12; these are the briefs checked):

| Brief | New | Still open | Cleared |
|---|---|---|---|
| Thu Nov 19 | Kevin (9, 12, 11, 17), Jay Z (8, 7, 5, 18) | – | – |
| Fri Nov 20 | – | Kevin, Jay Z | – |
| Mon Nov 23 | VeJohn (3, 13, 16, 13) | Jay Z, Kevin | – |
| Wed Nov 25 | – | Jay Z, VeJohn, Kevin | – |
| Thu Nov 26 | Omar (7 last week, 11 this week), Adam L (14, then 10) | Jay Z, VeJohn, Kevin | – |
| Fri Nov 27 | – | Omar, Jay Z, VeJohn, Adam L, Kevin | – |

## Sources

- #sales-leadership `C0ALMSYHZB6`: the Daily Sales Brief from Augustus, around 8:02am ET every day.
- `zain-smbdh/growth-pacing`: `lib/brief/cro/sources.ts` (`readWeeklyCalls`), `lib/brief/cro/model.ts` (`WEEK_CALLS_MIN`, `weekly`, ramping), `lib/brief/cro/draw.tsx` (`weeklyCard`: what's red).
