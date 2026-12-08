# Runbook: Monday and Wednesday alert run

Runs every Monday and Wednesday at **7:00am ET** (`CRON_TZ=America/New_York 0 7 * * 1,3`), after the closer scorecards, which start at 6:20am ET (Sheila, Nov 27, 2026) and have saved their snapshot 15 to 25 minutes later. Started by the scheduled task "Jay alerts – Monday/Wednesday run", from `main` of `sheila-smbdh/sales-management`. Today it runs one alert, `closer_pace` (`docs/alerts/closer-pace.md`); later alerts add steps here.

**What it may write** (only with the standing approval in Sheila's rules; see `docs/standing-approval.md`):
- Supabase setter-data: inserts and updates in `public.mgr_alerts`, inserts in `public.mgr_runs`. Inline curl, one request per command. Never a delete, never another table, never DDL.
- Google Sheet `12Mrk7uZfH8R-Wr6mWzgCZfONoHcFB9Xbq7wr3hp8Vj0` (Jay's Daily Action Tracker v2), tab **Closers**, rows 4 and below, through Composio's Google Sheets connection: the ranges `alerts/sheet.mjs sheet-rows` prints, nothing else.
- Slack: one DM to Sheila (`U0BM6J8KM32`) with the run summary. **From Augustus** (Sheila, Dec 8, 2026): Zain's Slack bot (`U0AQJDPAY4X`) sends it in Augustus's DM with Sheila (`D0BR6QP5WKF`), so she gets a notification, through the Slack Web API as `docs/AUGUSTUS.md` says (check with `auth.test` first, then `chat.postMessage`). Every "DM Sheila" below means this DM. If Augustus fails, send it from Sheila's own account with the Slack connector as before (to `U0BM6J8KM32`) and add one line saying posting as Augustus failed and why.

Everything else is read only. Never write to the closer scorecard repo, the 2M tracker, Close, Calendly, or any other tab or sheet. Never send anything to Jay or the closers.

Set `S` to a scratch directory and `TODAY` to today's date in ET (`YYYY-MM-DD`).

## Steps

1. **Code.** Clone or fetch `sheila-smbdh/sales-management` (this repo) and `sheila-smbdh/closer-scorecard` (public). The scorecard clone needs commit history for the "not sent" check: `git -C closer-scorecard fetch --depth=200 origin main`.
2. **Today's scorecard.** Look for `closer-scorecard/data/scorecard-$TODAY.json` on `main`.
   - Not there yet: fetch again every 5 minutes (`git -C closer-scorecard fetch --depth=200 origin main`, then check `origin/main`) until 8:30am ET. The scorecard run sometimes finishes late (Nov 25, 2026: 8:26am ET).
   - Still not there at 8:30am ET: insert one `mgr_runs` row (`alert_type` `closer_pace`, `ok` false, `notes` "no scorecard snapshot for <date> by 8:30am ET"), DM Sheila the same line, and stop. Don't touch `mgr_alerts` or the Sheet.
   - Today is the 1st (the monthly edition, no Monday or Wednesday snapshot): record a skipped run and stop.
3. **Read the Sheet.** Closers!A4:Q1000 (formatted values) into `$S/closers.json`.
4. **Read Supabase.** All `mgr_alerts` rows into `$S/alerts.json`:
   `curl -s "https://suoblmuvrmyfmuvlhqce.supabase.co/rest/v1/mgr_alerts?select=*" -H "apikey: x" -o $S/alerts.json`
5. **Jay's edits first.** `node alerts/sheet.mjs jay-changes $S/closers.json $S/alerts.json $TODAY > $S/jay.json`. For each entry, one PATCH:
   `curl -s -X PATCH "https://suoblmuvrmyfmuvlhqce.supabase.co/rest/v1/mgr_alerts?id=eq.<id>" -H "apikey: x" -H "Content-Type: application/json" -H "Prefer: return=minimal" -d '<set as JSON, plus "updated_at": now>'`
   Then read `mgr_alerts` again (step 4), so the check sees what Jay resolved.
6. **Open pace alerts.** From `$S/alerts.json`, the rows with `alert_type` `closer_pace` and status Open or In progress, into `$S/open.json`.
7. **Check.** `node alerts/closer-pace.mjs closer-scorecard/data/scorecard-$TODAY.json --scorecard-repo closer-scorecard --open $S/open.json > $S/plan.json`. If `run.skipped` is set (week 1), go to step 9 with nothing to apply.
8. **Apply the plan.**
   - `inserts`: one POST with all of them (every row with the same keys; fill missing ones with null).
   - `updates`: one PATCH per entry, by `id`, adding `"updated_at"`.
   - If a request fails, read the row back before retrying, so nothing happens twice.
9. **Sheet.** Read `mgr_alerts` again, then `node alerts/sheet.mjs sheet-rows $S/closers.json $S/alerts.json Closer > $S/sheet.json` and send its `data` in one `GOOGLESHEETS_UPDATE_VALUES_BATCH` (USER_ENTERED, account `googlesheets_gyte-urlar`). Read Closers back and check that the IDs, Status and Still a problem? match Supabase, and that Today and Jay's Day show no `#REF!` or `#ERROR!`.
10. **Log.** One `mgr_runs` insert: `alert_type` `closer_pace`, `source` the snapshot file, `card_sent` from the plan, counts of inserted, updated (still open) and cleared, `ok`, and short `notes` (who is newly flagged, who cleared).
11. **Tell Sheila.** One DM: "Jay alerts, <Mon|Wed> <date>: <n> new (<names>), <n> still open (<names>), <n> cleared (<names>). Cards <sent|not sent>." Add any failure in plain words.

## Fail loudly

If Supabase, the Sheet or the scorecard repo can't be read, write nothing, log a failed run if Supabase is reachable, and DM Sheila what failed. Never leave the Sheet half updated: if the Supabase writes succeeded but the Sheet update failed, say so in the DM. The next run brings the Sheet back in line, because `sheet-rows` always rebuilds from Supabase.
