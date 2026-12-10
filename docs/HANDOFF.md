# Handoff: Jay's alert system, next alerts

> **Dec 10, 2026 (Sheila):** `mgr_alerts` and `mgr_runs` moved from setter-data to SMB Lab (`lab.mgr_alerts`, `lab.mgr_runs` in call-reviewer). Where this file says setter-data, read lab; the runbooks and `CLAUDE.md` are current.

**From:** Claude Code cloud session with Sheila, Nov 27, 2026 (built the system and the first alert)
**To:** a fresh Claude Code cloud session with Sheila
**Mission:** keep building Jay's sales-management alerts one at a time with Sheila, on the system already in place.

Read this whole file first. Everything it points to is in this repo (`sheila-smbdh/sales-management`, branch `main`), in public repos you can clone, or reachable through this environment's connectors and network.

---

## 1. What this is

Sheila is building a daily decision tool for **Jay DeCristofaro**, the sales manager (Slack `U06Q63DTS13`).
- **Morning:** Jay opens his tracker and sees which alerts need action and what to do about each.
- **End of day:** he checks again to close the loops still open.
- **Helen Guo and Zain** use the same tracker to see what Jay did.

Today the tracker is a Google Sheet. It may later become a Vercel site that looks like the 2M tracker, so alert logic must not depend on the Sheet.

**Alerts are built one at a time.** For each one, Sheila says what it is, where the data comes from and the decision logic, and sends the repo that holds it. Don't go hunting through other repos ahead of her. She explicitly wants to go alert by alert.

**One alert is live:** `closer_pace`. It fires when a closer is at or below 20% of goal to date on the Monday or Wednesday closer scorecard. It's scheduled, and November is backfilled. The next session builds the next alert on the same pattern.

## 2. Where everything lives

| Resource | What it is | Read in full? |
|---|---|---|
| `CLAUDE.md` (this repo) | Repo rules: one row per problem, rows never move, scripts only compute, the alert list | Yes |
| `docs/alerts/closer-pace.md` | The first alert's full definition: firing rule, open/update/clear table, wording, November dry run. **The template for every new alert doc** | Yes |
| `alerts/closer-pace.mjs` | The pace check. Reads a closer-scorecard snapshot, runs that repo's own `src/metrics.mjs`, and prints `{run, inserts, updates}`. Changes nothing | Yes |
| `alerts/sheet.mjs` | Sheet helper. `jay-changes` reads Jay's gold columns back into Supabase; `sheet-rows` brings the Closers or Setters tab in line with `mgr_alerts`, with rows kept in place | Yes |
| `docs/RUNBOOK.md` | What the scheduled run does, step by step (Mon and Wed, 7:00am ET) | Yes |
| `docs/standing-approval.md` | The approval text, now live in Sheila's environment setup script | Skim |
| `supabase/001_mgr_alerts.sql` | Definitions of `mgr_alerts` (23 columns) and `mgr_runs` (10 columns). Both tables exist | Yes |
| Supabase setter-data `suoblmuvrmyfmuvlhqce` | `public.mgr_alerts`: 7 November `closer_pace` rows (Adam, Nick, Oliver open; Omar, Quinn, Solomon, Yobani resolved). `public.mgr_runs`: empty until the first scheduled run | Read with curl |
| Google Sheet **Jay's Daily Action Tracker v2**, `12Mrk7uZfH8R-Wr6mWzgCZfONoHcFB9Xbq7wr3hp8Vj0` | What Jay sees. Tabs: Today, Jay's Day, Closers, Setters, Onboarding, Training, Lists | Read through Composio |
| Original template `1cL--PDFUMHs1NcX7bivmul1t4eknUAJjbc5iH38sRPw` | Sheila's first mockup. **Never edit it** | No |
| `sheila-smbdh/closer-scorecard` (public) | Source of the pace alert: snapshots `data/scorecard-<date>.json`, goals `data/targets/<YYYY-MM>.json`, pace code `src/metrics.mjs`, `docs/ROUTINE.md`, Friday pipeline report `docs/PIPELINE_ROUTINE.md` | When an alert uses it |
| `zain-smbdh/smbdh-2m-tracker` | The 2M tracker. Its read API (`/api/read/*`, key in `$TRACKER_READ_TOKEN`) supplies actual cash. Guide: `~/.claude/TRACKER_READ_API.md` | When an alert uses it |
| Scheduled task `trig_011SSNEa9X8pcWKywAT6mU4x` | "Jay alerts – Monday/Wednesday run", `CRON_TZ=America/New_York 0 7 * * 1,3`. Connectors: Composio, Slack, Supabase, Close, GitHub | Read with `get_trigger` |

### The Sheet, in short

- **Closers and Setters tabs (17 columns):**

  | Col | Field | Col | Field |
  |---|---|---|---|
  | A | ID (hidden) | J | Source |
  | B | First seen | K | Repeats (30 days), formula |
  | C | Last seen | L | Still a problem? |
  | D | Days open, formula | M | What Jay did (gold) |
  | E | Who | N | Outcome / notes (gold) |
  | F | Alert type | O | Status (gold) |
  | G | Detail | P | Date resolved |
  | H | Suggested action | Q | Resolved by |
  | I | Priority | | |

  - Rows start at row 4.
  - D4 and K4 hold ARRAYFORMULAs. Never write D or K: send `null` for those cells so they're skipped.
  - Gold columns are Jay's.
- **Today tab:** brief header in rows 4 to 11 (stale Nov 11 values), then:
  - **Open right now:** counts, rows 13 to 19.
  - **Do first:** A23 spill, up to 40 rows, sorted by priority, then repeats, then days open.
  - **End of day:** closed by Jay today (A68), cleared on its own today (A85), still open with nothing done (A102).
  - **Onboarding flags:** row 133.
  - All of these are formulas over Closers and Setters.
- **Jay's Day tab:** for Helen and Zain. Current counts, plus one row per day for the last 30 days.
- **Lists tab:**
  - A: closer alert types, including "Off pace (20% or less of goal to date)".
  - B: setter types. C: What Jay did. D: Status. K: Priority. L: Resolved by.
  - Settings in N:O (min and max calls, booked-out limit, repeat window in O5).
  - New alert labels go in A or B, and the dropdown range on Closers F or Setters F gets widened to match.

## 3. Decisions locked (do not re-litigate)

- **Storage is Supabase setter-data** (`mgr_alerts`, `mgr_runs`), not the tracker or the Sheet. The Sheet is a view kept in sync.
- **One row per problem.** A repeat firing updates the open row (Last seen, Detail, numbers). A new row only appears when there's nothing open. If Jay marked it Resolved or False alarm and it's still true at the next check, a **new** row opens.
- **Rows never move on the Sheet.** They're matched by the ID in column A, and new alerts go below the last row.
- **Never write What Jay did or Outcome / notes on existing rows.** Write Status only to mark Resolved an alert that cleared on its own while it still says Open or In progress.
- **Alert ID format:** `<alert_type>:<who_key>:<first_seen YYYY-MM-DD>`.
- **Reuse the source repo's own code** for numbers people have already seen, so the alert matches what was sent.
- **`closer_pace` specifics:**
  - Cash only.
  - At or below 20% of the scorecard's goal to date.
  - Medium priority.
  - Fires even when cards weren't sent (the detail says so).
  - Week 1 of the month is skipped.
  - Clears above 20%, at month end, or when the closer leaves the scorecard.
- **Goal to date comes from the scorecard,** not the tracker: the targets file in closer-scorecard, spread by its weekly split. Only actual cash comes from the 2M tracker.
- **Run timing:** the closer scorecards start at 6:20am ET. The alert run starts at 7:00am ET and waits for a late snapshot until 8:30am ET.
- **The Sheet structure stays as is** until a couple more alerts exist. Sheila said: "the Google Sheets structure needs to be updated later, after we have a couple of alerts ready."
- **Original Sheet stays untouched.** All work happens in v2.

## 4. Changed since this work paused

1. **Nothing has run yet.** The first live scheduled run is **Mon Nov 30, 2026, about 7:02am ET**. If the new session starts after that, read `mgr_runs`, Sheila's DM summary and the Closers tab to see how it went before building anything.
2. **December targets** (`closer-scorecard/data/targets/2026-12.json`): Tyler and Oliver have no December goal, so no December cards and no December pace alerts for them. Oliver's open November alert closes on the first December card ("month ended"). Wed Dec 2 is week 1, so it opens nothing.
3. **Repo state:** `main` is the default branch and is current. The old work branch `claude/nice-clarke-5cd1ur` matches `main` and is no longer needed.

## 5. Blockers and unblock paths

- **Supabase DDL, for any new table or column:** owned by Sheila. Your keys can only read, or insert and update rows, and her rules forbid the Supabase connector for migrations. Unblock: write the SQL into `supabase/00N_*.sql`, show it to her, and she pastes it into https://supabase.com/dashboard/project/suoblmuvrmyfmuvlhqce/sql/new. Then confirm with a read.
- **Standing approval for new scheduled writes:** owned by Sheila. Her rules live in the Default environment's setup script, which writes `~/.claude/CLAUDE.md`. It's over 400 lines, and `update_environment` only takes 100, so you can't edit it yourself. Unblock: build the full updated script by taking the stored script (`get_environment` returns it) and adding the new section. Test-run it with `HOME=<tmp> bash script.sh`, diff the result against what's installed, and send her the file to paste into the environment settings.
- **Connectors on a new scheduled task:** owned by Sheila. Tasks created from a session get **no connectors**. Unblock: she adds Composio and Slack (and anything else needed) on the claude.ai scheduled tasks page. Then check with `get_trigger`.
- **Setters tab not wired:** owned by the next session, when the first setter alert arrives. `sheet.mjs sheet-rows` already takes `Setter`. The runbook and standing approval cover only the Closers tab today, so both need a Setters line, and the approval needs Sheila's sign-off.
- **No end-of-day run exists yet.** The Today tab's End of day lists depend on Date resolved and Resolved by, which only a run stamps. Today that's only the Mon/Wed run. Owned by Sheila to decide, when an alert needs a daily or end-of-day check.

## 6. First moves, in order

1. Read `CLAUDE.md`, this file, `docs/alerts/closer-pace.md`, `docs/RUNBOOK.md`, `alerts/closer-pace.mjs` and `alerts/sheet.mjs` in full. Tell Sheila what you loaded and what you can reach: a read of `mgr_alerts` with curl, a read of the v2 Sheet through Composio, and `get_trigger trig_011SSNEa9X8pcWKywAT6mU4x`.
2. If Mon Nov 30, 7am ET has passed, check the first live run (`mgr_runs`, the Closers tab, Sheila's DM) and tell Sheila in two lines whether it worked.
3. Ask Sheila for the next alert. For each alert, get or propose:
   - name and who it's about (closer, setter, team or onboarding)
   - data source (she'll say the Slack channel, repo or system, and send the repo)
   - firing condition
   - when it clears on its own, or that only Jay can close it
   - suggested action (her wording drives this)
   - priority (High, Medium or Low)
   - how often it's checked

   Propose defaults and confirm them. Don't assume.
4. Build it the same way as `closer_pace`:
   - write `docs/alerts/<name>.md`
   - write `alerts/<name>.mjs` that prints a plan
   - dry-run it on real history and show Sheila what it would have flagged
   - adjust the threshold with her
5. Wire it up: add its label to Lists, add its steps to the runbook (or a new runbook for a different schedule), backfill with her approval, and extend the standing approval and scheduled task if needed.

## 7. Tone, and Sheila's rules that bit last time

Sheila is direct and decides fast. Lead with the recommendation and the evidence, such as dry-run numbers on real data. Keep the machinery (branches, request formats) out of her face.

Her global rules (`~/.claude/CLAUDE.md`) apply in full:
- Approval before **any** write to Supabase, Sheets or Slack. Show the table or tab, the rows, and old and new values, then wait for a clear yes.
- Supabase only by inline curl, one request per command. **No scripts or files that call Supabase or Close.** Scripts compute; you send.
- Never delete anything in Close, and Close is read-only unless she approves.
- Direct connector first, Composio as backup. There's no direct Google Sheets editor connector here, so Sheets edits go through Composio, account `googlesheets_gyte-urlar`. Structural changes use `COMPOSIO_PROXY_EXECUTE` to `sheets.googleapis.com/v4/...:batchUpdate`.

### Technical traps hit last time, so you don't repeat them

- **Sheets quota.** Read quota is shared at the project level and often returns 429. Wait about 20 seconds and retry once. Duplicate `ranges=` query parameters on a raw GET returned only one range; use `GOOGLESHEETS_BATCH_GET` for several ranges.
- **Supabase bulk insert.** Every row in one POST must have the same keys; fill missing ones with `null`. A mismatch gives `PGRST102` and nothing is written.
- **`updateCells` blanks.** An empty cell `{}` in `updateCells` with `fields: userEnteredValue` **clears** that cell. That wiped the D4 and K4 formulas once. Use a values update with `null` to skip a cell.
- **Sheets LET formulas.** Avoid one-letter names like `c` or `r`. `IF(LEN(...))` inside LET needs `ARRAYFORMULA(...)` to apply to every row.
- **Closer-scorecard "not sent" check.** It reads the commit message, so the clone needs history: `git fetch --depth=200 origin main`. A depth-1 clone made every card look "not sent."
- **Closer-scorecard's own routine** says never to use `COMPOSIO_REMOTE_WORKBENCH` for its runs. Keep computing locally.

When anything feels heavy for Sheila: "If this feels hard or confusing at all, please reach out to Zain. He promises he wants to hear all about it, so he can make this feel like magic. Thank you for using it!"

## 8. Done means

- Each new alert has a doc in `docs/alerts/`, a plan-only script in `alerts/`, a dry run Sheila has seen, its label on the Lists tab, runbook steps, and a backfill she approved. It runs on a schedule with a standing approval and connectors in place.
- The alert table in `CLAUDE.md` lists it with its status.
- Once two or three alerts are live, revisit the Sheet layout with Sheila, as she asked.
- Sheila gets a plain summary after each alert goes live: what it flags, when it runs, and who's flagged right now.
