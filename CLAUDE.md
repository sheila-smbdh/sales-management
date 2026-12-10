# Sales management: alerts and next actions for Jay

Jay (sales manager) opens his tracker in the morning to see what needs action, and again at end of day to close loops. Helen and Zain use it to see what Jay did. Alerts are built one at a time with Sheila; each has a definition in `docs/alerts/` and code in `alerts/`.

## Where things live

- **Data store:** SMB Lab, `lab.mgr_alerts` and `lab.mgr_runs` in the call-reviewer Supabase project (`rcpzrxuhzacakrlglxuv`), from Dec 11, 2026 (Sheila, Dec 10, 2026). Reads go through the Management API read-only endpoint (`alerts/q_alerts.json`); writes are `.sql` files from `alerts/lab_sql.py` sent with the SMB Lab connector's `smb_lab_sql`, one call per file. Until Dec 10, 2026 the tables lived in setter-data (`suoblmuvrmyfmuvlhqce`, created Nov 27, 2026 from `supabase/001_mgr_alerts.sql`); never write there again.
- **What Jay sees:** Google Sheet "Jay's Daily Action Tracker v2" (`12Mrk7uZfH8R-Wr6mWzgCZfONoHcFB9Xbq7wr3hp8Vj0`). The original template `1cL--PDFUMHs1NcX7bivmul1t4eknUAJjbc5iH38sRPw` stays untouched. Gold headers are Jay's columns. Automation reads them back into Supabase (`alerts/sheet.mjs jay-changes`) and only writes them on a brand-new row, or to set Status to Resolved when a run cleared an alert that still shows Open or In progress.
- **A Vercel site** like the 2M tracker may replace the Sheet later. Keep alert logic independent of the Sheet.

## Alert rules of the road

- One row per problem: if an alert is already open for the same person and type, update it (Last seen, Detail); don't add a row. If it comes back after being resolved, add a new row.
- Each alert defines when it clears on its own. A run never overwrites What Jay did or Outcome / notes, and changes Status only as above.
- Rows never move on the Sheet (they're matched by the hidden ID in column A); new alerts go below the last row.
- Reuse the source repo's own code for numbers people have already seen (e.g. the closer scorecard's `src/metrics.mjs`), so the alert matches what was sent.
- Scripts only compute; they never call Supabase or the Sheet (Sheila's rule). The run sends what they print, one request per command, following `docs/RUNBOOK.md` (Mon/Wed) or `docs/RUNBOOK-daily.md` (weekdays).
- Alert scripts only print a plan of changes. Writing to Supabase or the Sheet is a separate step and needs Sheila's approval (see her global rules) until a standing approval covers it.

## Alerts

| Type | Doc | Status |
|---|---|---|
| `closer_pace` | `docs/alerts/closer-pace.md` | Live from Mon Nov 30, 2026: scheduled task "Jay alerts – Monday/Wednesday run" (`trig_011SSNEa9X8pcWKywAT6mU4x`), Mon and Wed 7:00am ET, following `docs/RUNBOOK.md`. November backfilled Nov 27. |
| `closer_calls_low` | `docs/alerts/closer-calls-low.md` | November backfilled Nov 30, 2026 (Supabase + Closers rows 11-16, label in Lists!A11, Closers F dropdown widened to Lists!A2:A11). Scheduled task "Jay alerts – weekday run" (`trig_01PQsQncQz6o1gtt7ADgxfET`), weekdays 8:15am ET, following `docs/RUNBOOK-daily.md`; first run Tue Dec 1, 2026. Needs Sheila's standing approval pasted and Supabase, Composio, Slack and GitHub connectors added on the task. |
