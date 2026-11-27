# Sales management: alerts and next actions for Jay

Jay (sales manager) opens his tracker in the morning to see what needs action, and again at end of day to close loops. Helen and Zain use it to see what Jay did. Alerts are built one at a time with Sheila; each has a definition in `docs/alerts/` and code in `alerts/`.

## Where things live

- **Data store:** Supabase setter-data project (`suoblmuvrmyfmuvlhqce`), tables `mgr_alerts` and `mgr_runs` (created Nov 27, 2026 from `supabase/001_mgr_alerts.sql`).
- **What Jay sees:** Google Sheet "Jay's Daily Action Tracker v2" (`12Mrk7uZfH8R-Wr6mWzgCZfONoHcFB9Xbq7wr3hp8Vj0`). The original template `1cL--PDFUMHs1NcX7bivmul1t4eknUAJjbc5iH38sRPw` stays untouched. Gold headers are Jay's columns; nothing automated writes to them.
- **A Vercel site** like the 2M tracker may replace the Sheet later. Keep alert logic independent of the Sheet.

## Alert rules of the road

- One row per problem: if an alert is already open for the same person and type, update it (Last seen, Detail); don't add a row. If it comes back after being resolved, add a new row.
- Each alert defines when it clears on its own. A run never overwrites Jay's Status, What Jay did or Outcome / notes.
- Reuse the source repo's own code for numbers people have already seen (e.g. the closer scorecard's `src/metrics.mjs`), so the alert matches what was sent.
- Alert scripts only print a plan of changes. Writing to Supabase or the Sheet is a separate step and needs Sheila's approval (see her global rules) until a standing approval covers it.

## Alerts

| Type | Doc | Status |
|---|---|---|
| `closer_pace` | `docs/alerts/closer-pace.md` | Logic done and dry-run on Nov 2026; not wired to Supabase or the Sheet |
