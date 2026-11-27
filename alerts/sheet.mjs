// Sheet <-> mgr_alerts helpers for the Closers / Setters tabs of "Jay's Daily Action Tracker v2".
// Computes changes only: it never calls Supabase or Google Sheets. The run sends what it prints.
//
//   node alerts/sheet.mjs jay-changes <sheet.json> <alerts.json> <today YYYY-MM-DD>
//     What Jay typed in the gold columns (What Jay did, Outcome / notes, Status) that Supabase doesn't
//     have yet. Prints [{ id, set }] for one PATCH each. Run it BEFORE the alert check, so an alert Jay
//     resolved isn't treated as still open.
//
//   node alerts/sheet.mjs sheet-rows <sheet.json> <alerts.json> <Closer|Setter>
//     Value ranges that bring the tab in line with mgr_alerts. Prints { data: [{ range, values }] } for
//     one Sheets values batch update (USER_ENTERED). Rows stay where they are (matched by the ID in
//     column A) so Jay's notes never shift; new alerts go below the last row. Jay's columns M:N are
//     only ever written for a new row (blank). Status (O) is written for a new row, and on an existing
//     row only when the run cleared it ("Cleared on its own") while the Sheet still says Open or
//     In progress. Days open (D) and Repeats (K) are formulas and never written.
//
// sheet.json: the tab's A4:Q rows as returned by a values read (FORMATTED_VALUE), i.e. { values: [[...], ...] }
// or just the array. alerts.json: mgr_alerts rows (select=*).

import fs from 'node:fs';

const [mode, sheetPath, alertsPath, arg] = process.argv.slice(2);
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const sheetRows = (() => { const s = read(sheetPath); return Array.isArray(s) ? s : (s.values ?? []); })();
const alerts = read(alertsPath);
const byId = new Map(alerts.map((a) => [a.id, a]));
const FIRST_ROW = 4;
const COL = { id: 0, jayAction: 12, jayNotes: 13, status: 14 };
const OPEN = ['Open', 'In progress'];
const DONE = ['Resolved', 'False alarm'];
const cell = (row, i) => (row?.[i] ?? '').toString().trim();
const blank = (v) => v ?? '';

if (mode === 'jay-changes') {
  const today = arg;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today ?? '')) throw new Error('jay-changes needs today as YYYY-MM-DD');
  const out = [];
  sheetRows.forEach((row) => {
    const a = byId.get(cell(row, COL.id));
    if (!a) return;
    const set = {};
    const jayAction = cell(row, COL.jayAction), jayNotes = cell(row, COL.jayNotes), status = cell(row, COL.status);
    if (jayAction !== blank(a.jay_action)) set.jay_action = jayAction || null;
    if (jayNotes !== blank(a.jay_notes)) set.jay_notes = jayNotes || null;
    if (status && status !== a.status && [...OPEN, ...DONE].includes(status)) {
      set.status = status;
      if (DONE.includes(status) && OPEN.includes(a.status)) { set.date_resolved = today; set.resolved_by = 'Jay'; }
      if (OPEN.includes(status)) { set.date_resolved = null; set.resolved_by = null; }
    }
    if (Object.keys(set).length) out.push({ id: a.id, set });
  });
  console.log(JSON.stringify(out, null, 2));
} else if (mode === 'sheet-rows') {
  const role = arg;
  if (!['Closer', 'Setter'].includes(role)) throw new Error('sheet-rows needs Closer or Setter');
  const tab = role === 'Closer' ? 'Closers' : 'Setters';
  const link = (a) => (a.source_url ? `=HYPERLINK("${a.source_url}","${(a.source ?? 'Source').replace(/"/g, '')}")` : blank(a.source));
  const left = (a) => [a.id, a.first_seen, a.last_seen];
  const mid = (a) => [a.who, a.alert_label, a.detail, blank(a.suggested_action), blank(a.priority), link(a)];
  const right = (a) => [blank(a.date_resolved), blank(a.resolved_by)];
  const data = [];
  const seen = new Set();
  let last = FIRST_ROW - 1;
  sheetRows.forEach((row, i) => {
    const r = FIRST_ROW + i;
    if (row.some((v) => `${v ?? ''}`.trim())) last = r;
    const a = byId.get(cell(row, COL.id));
    if (!a || a.role !== role) return;
    seen.add(a.id);
    data.push({ range: `${tab}!A${r}:C${r}`, values: [left(a)] });
    data.push({ range: `${tab}!E${r}:J${r}`, values: [mid(a)] });
    data.push({ range: `${tab}!L${r}`, values: [[blank(a.still_a_problem)]] });
    data.push({ range: `${tab}!P${r}:Q${r}`, values: [right(a)] });
    if (a.resolved_by === 'Cleared on its own' && OPEN.includes(cell(row, COL.status))) data.push({ range: `${tab}!O${r}`, values: [[a.status]] });
  });
  const fresh = alerts.filter((a) => a.role === role && !seen.has(a.id))
    .sort((x, y) => x.first_seen.localeCompare(y.first_seen) || x.who.localeCompare(y.who));
  fresh.forEach((a, i) => {
    const r = last + 1 + i;
    data.push({ range: `${tab}!A${r}:C${r}`, values: [left(a)] });
    data.push({ range: `${tab}!E${r}:J${r}`, values: [mid(a)] });
    data.push({ range: `${tab}!L${r}:Q${r}`, values: [[blank(a.still_a_problem), blank(a.jay_action), blank(a.jay_notes), a.status, ...right(a)]] });
  });
  console.log(JSON.stringify({ data, new_rows: fresh.length, updated_rows: seen.size }, null, 2));
} else {
  console.error('usage: node alerts/sheet.mjs jay-changes|sheet-rows <sheet.json> <alerts.json> <today|role>');
  process.exit(1);
}
