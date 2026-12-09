# Backlog: alerts and dashboard items for later

Items Sheila wants on Jay's management dashboard that are **not** in V1, because no running report computes them yet or a threshold is still undecided. V1 covers only alerts from reports that already run (Sheila, Dec 9, 2026).

Claude: read this at the start of every dashboard session and remind Sheila of anything whose "Ready when" has arrived.

| # | Item | Source table / report | What's missing | Ready when |
|---|---|---|---|---|
| 1 | Team fill rate over 75% (team booked + open slots under 47) | SMB Lab `fillrate.*` (smb_fillrate) | Not computed by any report. Check: does fill rate count team meetings / non-closer calls as filled? | Any time: data exists |
| 2 | Open slots next 7 days under 35, per closer (plus number of follow-up calls) | `fillrate.closer_day` (`follow_slots`) | Not computed by any report | Any time: data exists |
| 3 | Scheduled calls per day: under 3 or over 5 (all closers); setter promotes: ramp month 1 under 1/day or under 5/week, month 2 under 2/day or under 10/week | `eod.closer_day_final`, roster ramp dates | Not computed by any report | Any time: data exists |
| 4 | "Can't reach 15 calls this week": last week of the month bar is under 10 (70% of usual) | Augustus brief (growth-pacing) | Augustus always uses 15; needs a change in Zain's repo or ours | When Augustus flags are saved (see open decision) |
| 5 | Days booked out: median instead of average; count of calls more than 2.5 days out | Augustus brief | Augustus already uses a median; confirm the count is wanted | Any time |
| 6 | Weekly inbound setter alerts: low show rate (person or team) vs 90-day norm; low sets; low set rate (sets / live calls) | `inbound_sc_days` (weekly setter review card 1) | 90-day baseline; set rate isn't on the card; thresholds from Sheila | Baseline from about Jan 31, 2027 (tracking began Nov 2, 2026) |
| 7 | Weekly outbound (Incomplete Typeform) alerts: low dials, low sets | `outbound_sc_leads`, `outbound_sc_days` (card 2) | Baseline; dials paused right now | Once dials resume and ~90 days of data |
| 8 | Weekly call confirmation alerts: "not reached" counted as a miss high, "waiting on a decision" high | `call_confirm_raw_records` (card 3) | Thresholds from Sheila | When Sheila sets the numbers |
| 9 | Weekly call recovery alert: low lost calls worked | `call_confirm_raw_records` (card 3) | Threshold from Sheila | When Sheila sets the number |
| 10 | Incomplete Typeform daily report to Jay (today it goes to Sheila) | outbound-setter kit | Setters aren't dialing Incomplete Typeform leads | When dials resume |
| 11 | Setter "Not checked" days (Messi's price / booking report missing) | `inbound_sc_days` | Deliberately not an alert (Sheila, Dec 9, 2026). Sheila and Mitch are fixing Messi's reports | Don't build; S1 alerts only on real KPI misses |

## Open decisions (not backlog, waiting on Sheila)

- How Augustus flags reach the dashboard: read the Slack post, or Zain saves flags to a table.
- Team pace: banner only, daily item, or banner plus item when pace is "off".
