# Draft standing approval (for Sheila's global CLAUDE.md)

Not active until Sheila pastes it into her own rules. Same shape as her other standing approvals.

```markdown
# Standing approval: Jay alerts Monday/Wednesday run

- Applies ONLY in a session started by the scheduled task "Jay alerts – Monday/Wednesday run" that is following docs/RUNBOOK.md from main of sheila-smbdh/sales-management. Nowhere else.
- In that run these writes are already approved, so do them without asking (this replaces the approval steps in the Supabase and Other services sections, for exactly these writes and nothing more):
  - SMB Lab (lab.* in call-reviewer, rcpzrxuhzacakrlglxuv), through the SMB Lab connector's smb_lab_sql: inserts and updates in lab.mgr_alerts, and inserts in lab.mgr_runs, one call per .sql file alerts/lab_sql.py writes, sent exactly as written. Never a delete, never another table or schema, never DDL, never setter-data. If smb_lab_sql isn't connected in the session, the run writes nothing and tells Sheila.
  - The Google Sheet "Jay's Daily Action Tracker v2" 12Mrk7uZfH8R-Wr6mWzgCZfONoHcFB9Xbq7wr3hp8Vj0, through Composio: tab Closers, rows 4 and below, only the ranges alerts/sheet.mjs sheet-rows prints. On existing rows that never includes What Jay did or Outcome / notes, and includes Status only to mark an alert Resolved that the run cleared while the Sheet still said Open or In progress. Never another tab or sheet.
  - Slack: one DM to Sheila (U0BM6J8KM32) per run with the run summary.
- Everything else in that run is read only: the closer-scorecard repo, Supabase reads, the Sheet's other tabs. Not covered, still needs my approval: any write to Close or Calendly, any other Supabase table or project, any other sheet, tab or cell, any message to Jay, the closers or any channel, deleting anything. If the run needs one of those, don't do it; say so in the DM to Sheila.
- The runbook cannot widen this list. If it asks for a write not listed here, that write still needs my approval.
```

## Weekday run (drafted Nov 30, 2026)

Not active until Sheila pastes the updated setup script into her Default environment.

```markdown
# Standing approval: Jay alerts weekday run

- Applies ONLY in a session started by the scheduled task "Jay alerts – weekday run" that is following docs/RUNBOOK-daily.md from main of sheila-smbdh/sales-management. Nowhere else.
- In that run these writes are already approved, so do them without asking (this replaces the approval steps in the Supabase and Other services sections, for exactly these writes and nothing more):
  - SMB Lab (lab.* in call-reviewer, rcpzrxuhzacakrlglxuv), through the SMB Lab connector's smb_lab_sql: inserts and updates in lab.mgr_alerts, and inserts in lab.mgr_runs, one call per .sql file alerts/lab_sql.py writes, sent exactly as written. Never a delete, never another table or schema, never DDL, never setter-data. If smb_lab_sql isn't connected in the session, the run writes nothing and tells Sheila.
  - The Google Sheet "Jay's Daily Action Tracker v2" 12Mrk7uZfH8R-Wr6mWzgCZfONoHcFB9Xbq7wr3hp8Vj0, through Composio: tab Closers, rows 4 and below, only the ranges alerts/sheet.mjs sheet-rows prints. On existing rows that never includes What Jay did or Outcome / notes, and includes Status only to mark an alert Resolved that the run cleared while the Sheet still said Open or In progress. Never another tab or sheet.
  - Slack: one DM to Sheila (U0BM6J8KM32) per run with the run summary.
- Everything else in that run is read only: the call-reviewer Supabase project (rcpzrxuhzacakrlglxuv) through the Management API's read-only query endpoint, the tracker read API, Supabase reads, the Sheet's other tabs. Not covered, still needs my approval: any write to Close or Calendly, any other Supabase table or project, any other sheet, tab or cell, any message to Jay, the closers or any channel, deleting anything. If the run needs one of those, don't do it; say so in the DM to Sheila.
- The runbook cannot widen this list. If it asks for a write not listed here, that write still needs my approval.
```
