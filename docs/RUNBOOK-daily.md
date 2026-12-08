# Runbook: weekday alert run

Runs every weekday at **8:15am ET** (`CRON_TZ=America/New_York 15 8 * * 1-5`). Started by the scheduled task "Jay alerts – weekday run", from `main` of `sheila-smbdh/sales-management`. Today it runs one alert, `closer_calls_low` (`docs/alerts/closer-calls-low.md`); later daily alerts add steps here. The Monday/Wednesday pace run has its own runbook (`docs/RUNBOOK.md`).

**What it may write** (only with the standing approval "Jay alerts weekday run" in Sheila's rules):
- Supabase setter-data: inserts and updates in `public.mgr_alerts`, inserts in `public.mgr_runs`. Inline curl, one request per command. Never a delete, never another table, never DDL.
- Google Sheet `12Mrk7uZfH8R-Wr6mWzgCZfONoHcFB9Xbq7wr3hp8Vj0` (Jay's Daily Action Tracker v2), tab **Closers**, rows 4 and below, through Composio's Google Sheets connection (account `googlesheets_gyte-urlar`): the ranges `alerts/sheet.mjs sheet-rows` prints, nothing else.
- Slack: one DM to Sheila (`U0BM6J8KM32`) with the run summary. **From Augustus** (Sheila, Dec 8, 2026): Zain's Slack bot (`U0AQJDPAY4X`) sends it in Augustus's DM with Sheila (`D0BR6QP5WKF`), so she gets a notification, through the Slack Web API as `docs/AUGUSTUS.md` says (check with `auth.test` first, then `chat.postMessage`). Every "DM Sheila" below means this DM. If Augustus fails, send it from Sheila's own account with the Slack connector as before (to `U0BM6J8KM32`) and add one line saying posting as Augustus failed and why.

Everything else is read only: the call-reviewer Supabase project (through the Management API's read-only query endpoint), the 2M tracker read API, the Sheet's other tabs. Never write to the call-reviewer project, Close, Calendly, or any other tab or sheet. Never send anything to Jay or the closers.

Set `S` to a scratch directory and `TODAY` to today's date in ET (`YYYY-MM-DD`). Set `FROM` to the Sunday six weeks before this week's Sunday (`YYYY-MM-DD`).

## Steps

1. **Code.** Clone `sheila-smbdh/sales-management` (this repo), `main`.
2. **EOD freshness.** Read the latest EOD poll:
   `curl -s -X POST "https://api.supabase.com/v1/projects/rcpzrxuhzacakrlglxuv/database/query/read-only" -H "Content-Type: application/json" -d '{"query":"select finished_at::text as f, close_ok from eod.poll_run order by id desc limit 1"}'`
   If it finished more than 24 hours ago, or `close_ok` is false, the EOD data is stale: insert one `mgr_runs` row (`alert_type` `closer_calls_low`, `ok` false, `notes` saying so), DM Sheila the same line, and stop. Don't touch `mgr_alerts` or the Sheet.
3. **EOD live calls.** Into `$S/eod.json`:
   `curl -s -X POST "https://api.supabase.com/v1/projects/rcpzrxuhzacakrlglxuv/database/query/read-only" -H "Content-Type: application/json" -d '{"query":"select day::text as \"day\", closer, showed from eod.closer_day_final where day >= '"'"'<FROM>'"'"' order by 1, 2"}' -o $S/eod.json`
   It must be a JSON array. An object with `message` is an error: fail loudly.
4. **Roster.** `curl -s -H "Authorization: Bearer $TRACKER_READ_TOKEN" "https://smbdh-2m-tracker.vercel.app/api/read/roster" -o $S/roster.json`. `ok` must be true.
5. **Read the Sheet.** Closers!A4:Q1000 (formatted values) into `$S/closers.json`.
6. **Read Supabase.** All `mgr_alerts` rows into `$S/alerts.json`:
   `curl -s "https://suoblmuvrmyfmuvlhqce.supabase.co/rest/v1/mgr_alerts?select=*" -H "apikey: x" -o $S/alerts.json`
7. **Jay's edits first.** `node alerts/sheet.mjs jay-changes $S/closers.json $S/alerts.json $TODAY > $S/jay.json`. For each entry, one PATCH:
   `curl -s -X PATCH "https://suoblmuvrmyfmuvlhqce.supabase.co/rest/v1/mgr_alerts?id=eq.<id>" -H "apikey: x" -H "Content-Type: application/json" -H "Prefer: return=minimal" -d '<set as JSON, plus "updated_at": now>'`
   Then read `mgr_alerts` again (step 6), so the check sees what Jay resolved.
8. **Open alerts.** From `$S/alerts.json`, the rows with `alert_type` `closer_calls_low` and status Open or In progress, into `$S/open.json`.
9. **Check.** `node alerts/closer-calls-low.mjs $TODAY $S/eod.json $S/roster.json --open $S/open.json > $S/plan.json`.
10. **Apply the plan.**
    - `inserts`: one POST with all of them (every row with the same keys; fill missing ones with null).
    - `updates`: one PATCH per entry, by `id`, adding `"updated_at"`.
    - If a request fails, read the row back before retrying, so nothing happens twice.
11. **Sheet.** Read `mgr_alerts` again, then `node alerts/sheet.mjs sheet-rows $S/closers.json $S/alerts.json Closer > $S/sheet.json` and send its `data` in one `GOOGLESHEETS_UPDATE_VALUES_BATCH` (USER_ENTERED). Read Closers back and check that the IDs, Status and Still a problem? match Supabase, and that Today and Jay's Day show no `#REF!` or `#ERROR!`.
12. **Log.** One `mgr_runs` insert: `alert_type` `closer_calls_low`, `source` "eod.closer_day_final through <plan.run.data_through>", `card_sent` null, counts of inserted, updated (still open) and cleared, `ok`, and short `notes` (who is newly flagged, who cleared, who is held).
13. **Tell Sheila.** One DM: "Jay alerts, weekday run <Day Mon d>: short on live calls: <n> new (<names>), <n> still open (<names>), <n> cleared (<names>)." Add any failure in plain words.

## Fail loudly

If the EOD data, the roster, Supabase or the Sheet can't be read, write nothing, log a failed run if Supabase is reachable, and DM Sheila what failed. If the Supabase writes succeeded but the Sheet update failed, say so in the DM. The next run brings the Sheet back in line, because `sheet-rows` always rebuilds from Supabase.

## On Mondays and Wednesdays

The pace run (`docs/RUNBOOK.md`) starts at 7:00am ET and can wait for its snapshot until 8:30am ET, so the two runs can overlap. Both rebuild the Closers tab from Supabase, so whichever finishes second leaves it right. If this run reads the Sheet while the pace run is between its Supabase writes and its Sheet write, the pace run's next Sheet write still fixes it.
