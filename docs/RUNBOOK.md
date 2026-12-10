# Runbook: Monday and Wednesday alert run

Runs every Monday and Wednesday at **7:00am ET** (`CRON_TZ=America/New_York 0 7 * * 1,3`), after the closer scorecards, which start at 6:20am ET (Sheila, Nov 27, 2026) and have saved their snapshot 15 to 25 minutes later. Started by the scheduled task "Jay alerts – Monday/Wednesday run", from `main` of `sheila-smbdh/sales-management`. Today it runs one alert, `closer_pace` (`docs/alerts/closer-pace.md`); later alerts add steps here.

**What it may write** (only with the standing approval in Sheila's rules; see `docs/standing-approval.md`):
- SMB Lab (call-reviewer `lab.*`), through `smb_lab_sql`: inserts and updates in `lab.mgr_alerts`, inserts in `lab.mgr_runs`, one call per `.sql` file `alerts/lab_sql.py` writes, sent exactly as written. Never a delete, never another table or schema, never DDL. Never write to setter-data.
- Google Sheet `12Mrk7uZfH8R-Wr6mWzgCZfONoHcFB9Xbq7wr3hp8Vj0` (Jay's Daily Action Tracker v2), tab **Closers**, rows 4 and below, through Composio's Google Sheets connection: the ranges `alerts/sheet.mjs sheet-rows` prints, nothing else.
- Slack: one DM to Sheila (`U0BM6J8KM32`) with the run summary. **From Augustus** (Sheila, Dec 8, 2026): Zain's Slack bot (`U0AQJDPAY4X`) sends it in Augustus's DM with Sheila (`D0BR6QP5WKF`), so she gets a notification, through the Slack Web API as `docs/AUGUSTUS.md` says (check with `auth.test` first, then `chat.postMessage`). Every "DM Sheila" below means this DM. If Augustus fails, send it from Sheila's own account with the Slack connector as before (to `U0BM6J8KM32`) and add one line saying posting as Augustus failed and why.

Everything else is read only. Never write to the closer scorecard repo, the 2M tracker, Close, Calendly, or any other tab or sheet. Never send anything to Jay or the closers.

Set `S` to a scratch directory and `TODAY` to today's date in ET (`YYYY-MM-DD`).

**How SMB Lab writes work** (Sheila, Dec 10, 2026: `mgr_alerts` and `mgr_runs` moved from setter-data to `lab.*` in the call-reviewer project; never write to setter-data). `alerts/lab_sql.py` turns each change into a `.sql` file and prints its path. Send each file with the SMB Lab connector's `smb_lab_sql` (sql = the file's exact contents), one call per file, in the order printed. Each call returns the ids it wrote: check the count. If a call fails, read `lab.mgr_alerts` back before sending it again, so nothing happens twice. If `smb_lab_sql` isn't connected in the session, write nothing (no Supabase, no Sheet), and DM Sheila "Jay alerts: SMB Lab (smb_lab_sql) isn't connected on the task, nothing written". To log a run (any `mgr_runs` insert below), put the row in `$S/run.json` (one JSON object with the `mgr_runs` columns, no `id`) and `python3 alerts/lab_sql.py run $S/run.json $S/lab`.

## Steps

1. **Code.** Clone or fetch `sheila-smbdh/sales-management` (this repo) and `sheila-smbdh/closer-scorecard` (public). The scorecard clone needs commit history for the "not sent" check: `git -C closer-scorecard fetch --depth=200 origin main`.
2. **Today's scorecard.** Look for `closer-scorecard/data/scorecard-$TODAY.json` on `main`.
   - Not there yet: fetch again every 5 minutes (`git -C closer-scorecard fetch --depth=200 origin main`, then check `origin/main`) until 8:30am ET. The scorecard run sometimes finishes late (Nov 25, 2026: 8:26am ET).
   - Still not there at 8:30am ET: insert one `mgr_runs` row (`alert_type` `closer_pace`, `ok` false, `notes` "no scorecard snapshot for <date> by 8:30am ET"), DM Sheila the same line, and stop. Don't touch `mgr_alerts` or the Sheet.
   - Today is the 1st (the monthly edition, no Monday or Wednesday snapshot): record a skipped run and stop.
3. **Read the Sheet.** Closers!A4:Q1000 (formatted values) into `$S/closers.json`.
4. **Read Supabase.** All `lab.mgr_alerts` rows into `$S/alerts.json`:
   `curl -s -X POST "https://api.supabase.com/v1/projects/rcpzrxuhzacakrlglxuv/database/query/read-only" -H "Content-Type: application/json" -d @alerts/q_alerts.json -o $S/alerts_raw.json`, then `python3 alerts/lab_sql.py unwrap $S/alerts_raw.json $S/alerts.json` (it stops on an error answer: fail loudly).
5. **Jay's edits first.** `node alerts/sheet.mjs jay-changes $S/closers.json $S/alerts.json $TODAY > $S/jay.json`. If it has entries, `python3 alerts/lab_sql.py updates $S/jay.json $S/lab/jay <now ISO UTC>` and send each file with `smb_lab_sql` (one update per file).
   Then read `mgr_alerts` again (step 4), so the check sees what Jay resolved.
6. **Open pace alerts.** From `$S/alerts.json`, the rows with `alert_type` `closer_pace` and status Open or In progress, into `$S/open.json`.
7. **Check.** `node alerts/closer-pace.mjs closer-scorecard/data/scorecard-$TODAY.json --scorecard-repo closer-scorecard --open $S/open.json > $S/plan.json`. If `run.skipped` is set (week 1), go to step 9 with nothing to apply.
8. **Apply the plan.**
   - `inserts`: `python3 alerts/lab_sql.py inserts $S/plan.json $S/lab/plan <now ISO UTC>`, one file with all of them.
   - `updates`: `python3 alerts/lab_sql.py updates $S/plan.json $S/lab/plan <now ISO UTC>`, one file per entry.
   - Send each file with `smb_lab_sql`. If a call fails, read `lab.mgr_alerts` back before retrying, so nothing happens twice.
9. **Sheet.** Read `mgr_alerts` again, then `node alerts/sheet.mjs sheet-rows $S/closers.json $S/alerts.json Closer > $S/sheet.json` and send its `data` in one `GOOGLESHEETS_UPDATE_VALUES_BATCH` (USER_ENTERED, account `googlesheets_gyte-urlar`). Read Closers back and check that the IDs, Status and Still a problem? match Supabase, and that Today and Jay's Day show no `#REF!` or `#ERROR!`.
10. **Log.** One `mgr_runs` insert: `alert_type` `closer_pace`, `source` the snapshot file, `card_sent` from the plan, counts of inserted, updated (still open) and cleared, `ok`, and short `notes` (who is newly flagged, who cleared).
11. **Tell Sheila.** One DM: "Jay alerts, <Mon|Wed> <date>: <n> new (<names>), <n> still open (<names>), <n> cleared (<names>). Cards <sent|not sent>." Add any failure in plain words.

## Fail loudly

If Supabase, the Sheet or the scorecard repo can't be read, write nothing, log a failed run if Supabase is reachable, and DM Sheila what failed. Never leave the Sheet half updated: if the Supabase writes succeeded but the Sheet update failed, say so in the DM. The next run brings the Sheet back in line, because `sheet-rows` always rebuilds from Supabase.
