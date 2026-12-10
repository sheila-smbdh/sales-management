# Runbook: weekday alert run

Runs every weekday at **8:15am ET** (`CRON_TZ=America/New_York 15 8 * * 1-5`). Started by the scheduled task "Jay alerts – weekday run", from `main` of `sheila-smbdh/sales-management`. Today it runs one alert, `closer_calls_low` (`docs/alerts/closer-calls-low.md`); later daily alerts add steps here. The Monday/Wednesday pace run has its own runbook (`docs/RUNBOOK.md`).

**What it may write** (only with the standing approval "Jay alerts weekday run" in Sheila's rules):
- SMB Lab (call-reviewer `lab.*`), through `smb_lab_sql`: inserts and updates in `lab.mgr_alerts`, inserts in `lab.mgr_runs`, one call per `.sql` file `alerts/lab_sql.py` writes, sent exactly as written. Never a delete, never another table or schema, never DDL. Never write to setter-data.
- Google Sheet `12Mrk7uZfH8R-Wr6mWzgCZfONoHcFB9Xbq7wr3hp8Vj0` (Jay's Daily Action Tracker v2), tab **Closers**, rows 4 and below, through Composio's Google Sheets connection (account `googlesheets_gyte-urlar`): the ranges `alerts/sheet.mjs sheet-rows` prints, nothing else.
- Slack: one DM to Sheila (`U0BM6J8KM32`) with the run summary. **From Augustus** (Sheila, Dec 8, 2026): Zain's Slack bot (`U0AQJDPAY4X`) sends it in Augustus's DM with Sheila (`D0BR6QP5WKF`), so she gets a notification, through the Slack Web API as `docs/AUGUSTUS.md` says (check with `auth.test` first, then `chat.postMessage`). Every "DM Sheila" below means this DM. If Augustus fails, send it from Sheila's own account with the Slack connector as before (to `U0BM6J8KM32`) and add one line saying posting as Augustus failed and why.

Everything else is read only: the call-reviewer Supabase project outside `lab.mgr_alerts` and `lab.mgr_runs` (through the Management API's read-only query endpoint), the 2M tracker read API, the Sheet's other tabs. Never write to any other table, setter-data, Close, Calendly, or any other tab or sheet. Never send anything to Jay or the closers.

Set `S` to a scratch directory and `TODAY` to today's date in ET (`YYYY-MM-DD`). Set `FROM` to the Sunday six weeks before this week's Sunday (`YYYY-MM-DD`).

**How SMB Lab writes work** (Sheila, Dec 10, 2026: `mgr_alerts` and `mgr_runs` moved from setter-data to `lab.*` in the call-reviewer project; never write to setter-data). `alerts/lab_sql.py` turns each change into a `.sql` file and prints its path. Send each file with the SMB Lab connector's `smb_lab_sql` (sql = the file's exact contents), one call per file, in the order printed. Each call returns the ids it wrote: check the count. If a call fails, read `lab.mgr_alerts` back before sending it again, so nothing happens twice. If `smb_lab_sql` isn't connected in the session, write nothing (no Supabase, no Sheet), and DM Sheila "Jay alerts: SMB Lab (smb_lab_sql) isn't connected on the task, nothing written". To log a run (any `mgr_runs` insert below), put the row in `$S/run.json` (one JSON object with the `mgr_runs` columns, no `id`) and `python3 alerts/lab_sql.py run $S/run.json $S/lab`.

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
6. **Read Supabase.** All `lab.mgr_alerts` rows into `$S/alerts.json`:
   `curl -s -X POST "https://api.supabase.com/v1/projects/rcpzrxuhzacakrlglxuv/database/query/read-only" -H "Content-Type: application/json" -d @alerts/q_alerts.json -o $S/alerts_raw.json`, then `python3 alerts/lab_sql.py unwrap $S/alerts_raw.json $S/alerts.json` (it stops on an error answer: fail loudly).
7. **Jay's edits first.** `node alerts/sheet.mjs jay-changes $S/closers.json $S/alerts.json $TODAY > $S/jay.json`. If it has entries, `python3 alerts/lab_sql.py updates $S/jay.json $S/lab/jay <now ISO UTC>` and send each file with `smb_lab_sql` (one update per file).
   Then read `mgr_alerts` again (step 6), so the check sees what Jay resolved.
8. **Open alerts.** From `$S/alerts.json`, the rows with `alert_type` `closer_calls_low` and status Open or In progress, into `$S/open.json`.
9. **Check.** `node alerts/closer-calls-low.mjs $TODAY $S/eod.json $S/roster.json --open $S/open.json > $S/plan.json`.
10. **Apply the plan.**
    - `inserts`: `python3 alerts/lab_sql.py inserts $S/plan.json $S/lab/plan <now ISO UTC>`, one file with all of them.
    - `updates`: `python3 alerts/lab_sql.py updates $S/plan.json $S/lab/plan <now ISO UTC>`, one file per entry.
    - Send each file with `smb_lab_sql`. If a call fails, read `lab.mgr_alerts` back before retrying, so nothing happens twice.
11. **Sheet.** Read `mgr_alerts` again, then `node alerts/sheet.mjs sheet-rows $S/closers.json $S/alerts.json Closer > $S/sheet.json` and send its `data` in one `GOOGLESHEETS_UPDATE_VALUES_BATCH` (USER_ENTERED). Read Closers back and check that the IDs, Status and Still a problem? match Supabase, and that Today and Jay's Day show no `#REF!` or `#ERROR!`.
12. **Log.** One `mgr_runs` insert: `alert_type` `closer_calls_low`, `source` "eod.closer_day_final through <plan.run.data_through>", `card_sent` null, counts of inserted, updated (still open) and cleared, `ok`, and short `notes` (who is newly flagged, who cleared, who is held).
13. **Tell Sheila.** One DM: "Jay alerts, weekday run <Day Mon d>: short on live calls: <n> new (<names>), <n> still open (<names>), <n> cleared (<names>)." Add any failure in plain words.

## Fail loudly

If the EOD data, the roster, Supabase or the Sheet can't be read, write nothing, log a failed run if Supabase is reachable, and DM Sheila what failed. If the Supabase writes succeeded but the Sheet update failed, say so in the DM. The next run brings the Sheet back in line, because `sheet-rows` always rebuilds from Supabase.

## On Mondays and Wednesdays

The pace run (`docs/RUNBOOK.md`) starts at 7:00am ET and can wait for its snapshot until 8:30am ET, so the two runs can overlap. Both rebuild the Closers tab from Supabase, so whichever finishes second leaves it right. If this run reads the Sheet while the pace run is between its Supabase writes and its Sheet write, the pace run's next Sheet write still fixes it.
