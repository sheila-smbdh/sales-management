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

From "Jay's Sales Management Cadence" (claude.ai artifact KnW3By2K8M2k3NjxYrBBUB, tab Main Plan), Sheila's full list of alerts she ultimately wants. Items not covered in round one (Sheila, Dec 9, 2026):

| # | Item | Source table / report | What's missing | Ready when |
|---|---|---|---|---|
| 12 | Pipeline: weekly, under 80% of high-confidence deals closed; monthly, under 50% of soft verbals closed. Metrics: # high confidence, # soft verbal, # working/good call, hit rate | Pipeline Review Sheet (1pX0nlLTJkQ-cAzgUk0QLQrhX6xjfaviAFoQIc_NaHVc) | No report computes it | When a pipeline report exists |
| 13 | Believability score per closer (also for the closer scorecard) | none | How to capture the data | Undecided |
| 14 | Re-engagement: by closer (leads sent, open rate, replies, positive replies, booked calls) and response time to positive replies (median in work hours, # within 15 min, # still waiting), checked 24h and 3 days after each send. Trigger idea: median response over 4 work hours. Action undecided | Close | Regular report first, then alerts. After every Wednesday send, or weeks 3/4 only? Until then, Jay's manual daily "re-engagement check" stays | When the report is built |
| 15 | On-call performance: end-of-call compliance, objection handling red | Messi call reviewer | Follow up with Mitch | When Mitch's data is available |
| 16 | Tone watcher (rude = high alert) | Messi / Mitch | Re-activate with Mitch | When re-activated |
| 17 | CRM cleanliness: 100% clear on SMS and email | none | Not built | Undecided |
| 18 | Closer EOD report not completed (action: tell closer to complete) | Nero already alerts | Decide whether Jay needs a dashboard item too, and whether Nero's output is readable | Any time |
| 19 | Nice to have: automated verbal/offer detection; overnight responsiveness | none | Not built | Later |
| 20 | S2C show rate under the usual median; setter booked calls, fill rate, sets under the usual median | Augustus show rate card, `inbound_sc_days` | Median baselines (see #6) | With #6 |
| 21 | New hire milestones (ramp month 1/2/3; ramp table to add target numbers) and call reviews due (Friday and day-of), for new closers and setter promotes | Scheduled tasks "New Closer Daily milestone sweep" and "Saturday ramp table" (closer-ramping repo) post to #new-hire-onboarding | Running; decide whether Jay also gets dashboard items | Any time |
| 22 | Recruiting: alert when an interview is upcoming (action: fill out recruiting tracker, give team a qualitative update) | Calendar | Not built | Later |
| 23 | Repeat offense: alert when the same alert fires for someone 3 times | The dashboard's own alert history | Needs a few weeks of dashboard history | About a month after launch |

## Open decisions (not backlog, waiting on Sheila)

- How Augustus flags reach the dashboard: read the Slack post, or Zain saves flags to a table.
- Team pace: banner only, daily item, or banner plus item when pace is "off".
