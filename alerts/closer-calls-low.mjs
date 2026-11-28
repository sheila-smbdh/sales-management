// Closer short on live calls (docs/alerts/closer-calls-low.md).
//
// Usage:
//   node alerts/closer-calls-low.mjs <run-date YYYY-MM-DD> <eod-days.json> <roster.json> [--open <open-alerts.json>]
//
// eod-days.json: rows of eod.closer_day_final (call-reviewer Supabase project rcpzrxuhzacakrlglxuv),
//   at least { day, closer, showed }, covering the 5 Sunday-to-Saturday weeks before the run date's week
//   and the run date's week so far. "showed" is the day's live calls.
// roster.json: the 2M tracker's /api/read/roster response (or its data.people array). Decides who is an active
//   closer; ramping closers and setters are left out.
// --open: mgr_alerts rows of this alert type that are still Open or In progress.
//
// Only days before the run date count (the run is in the morning; today isn't finished).
// Prints a plan, and changes nothing anywhere:
//   { run, inserts: [rows to add], updates: [{ id, set: {columns to change} }] }

import fs from 'node:fs';

export const ALERT_TYPE = 'closer_calls_low';
export const ALERT_LABEL = 'Short on live calls (under 10 a week)';
export const PRIORITY = 'Medium';
// Sheila, Nov 27, 2026: under 10 live calls in a week is a red week.
export const WEEK_LIVE_MIN = 10;
// Red in at least this many of the last four finished weeks.
export const CHRONIC_WEEKS = 3;
// The current week is pro-rated (Sheila, Nov 27, 2026): behind when live calls so far are under
// 2 per workday (Mon-Fri) already finished this week.
export const PER_WORKDAY = WEEK_LIVE_MIN / 5;
const OPEN = ['Open', 'In progress'];
// The Sheet's Source column links here: the EOD table in the call-reviewer project's table editor.
export const EOD_TABLE_URL = 'https://supabase.com/dashboard/project/rcpzrxuhzacakrlglxuv/editor/171492?schema=eod';
// EOD full names that don't follow "first name + last initial" on the tracker roster.
const ALIASES = { 'Jordan Zadrozny': 'Jay Z' };

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const pos = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const [runDate, eodPath, rosterPath] = pos;
if (!/^\d{4}-\d{2}-\d{2}$/.test(runDate ?? '') || !eodPath || !rosterPath) {
  console.error('usage: node alerts/closer-calls-low.mjs <run-date> <eod-days.json> <roster.json> [--open <open.json>]');
  process.exit(1);
}
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const eod = read(eodPath);
const rosterRaw = read(rosterPath);
const roster = (Array.isArray(rosterRaw) ? rosterRaw : rosterRaw.data?.people ?? rosterRaw.people ?? []).filter((r) => r.role === 'closer');
const openRows = opt('--open') ? read(opt('--open')) : [];

const DAY = 86400_000;
const ms = (d) => Date.parse(`${d}T00:00:00Z`);
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const label = (d, o = { month: 'short', day: 'numeric' }) => new Date(ms(d) + 12 * 3600_000).toLocaleDateString('en-US', { ...o, timeZone: 'UTC' });
const run = ms(runDate);
const thisSun = run - new Date(run).getUTCDay() * DAY;
const weeks = [4, 3, 2, 1].map((k) => iso(thisSun - k * 7 * DAY)); // last four finished weeks, oldest first
const thisWeek = iso(thisSun);
// Workdays (Mon-Fri) of this week that finished before the run date
let workdays = 0;
for (let t = thisSun; t < run; t += DAY) { const wd = new Date(t).getUTCDay(); if (wd >= 1 && wd <= 5) workdays++; }
const bar = workdays * PER_WORKDAY;
const lastDay = iso(run - DAY);

// EOD name -> roster entry
const rosterFor = (full) => {
  if (ALIASES[full]) return roster.find((r) => r.name === ALIASES[full]);
  const [first, ...rest] = full.trim().split(/\s+/);
  const lastInitial = rest.at(-1)?.[0]?.toUpperCase();
  return roster.find((r) => {
    const [rf, ri] = r.name.trim().split(/\s+/);
    return rf.toLowerCase() === first.toLowerCase() && (!ri || ri[0].toUpperCase() === lastInitial);
  });
};

// live calls per closer: [4 finished weeks..., this week so far]
const live = new Map();
for (const r of eod) {
  const day = String(r.day).slice(0, 10);
  if (day >= runDate) continue;
  const who = rosterFor(r.closer);
  if (!who) continue;
  const i = day >= thisWeek ? 4 : weeks.findIndex((w, j) => day >= w && day < (weeks[j + 1] ?? thisWeek));
  if (i < 0) continue;
  const row = live.get(who.rep_id) ?? { who, counts: [0, 0, 0, 0, 0] };
  row.counts[i] += Number(r.showed ?? 0);
  live.set(who.rep_id, row);
}
for (const who of roster) if (who.status === 'active' && !live.has(who.rep_id)) live.set(who.rep_id, { who, counts: [0, 0, 0, 0, 0] });

const plan = {
  run: { alert_type: ALERT_TYPE, run_date: runDate, weeks: [...weeks, thisWeek], workdays_this_week: workdays, this_week_bar: bar, data_through: lastDay },
  inserts: [], updates: [],
};

const throughLabel = label(lastDay, { weekday: 'short', month: 'short', day: 'numeric' });
const detailFor = (c, why) => {
  const parts = [];
  // Wording: Sheila, Nov 28, 2026
  if (why.chronic) parts.push(`Under ${WEEK_LIVE_MIN} live calls taken in ${why.redCount} of the last 4 weeks (${weeks.map((w, i) => `week of ${label(w)}: ${c[i]}`).join(', ')}).`);
  if (why.recent) parts.push(`${why.chronic ? 'Also u' : 'U'}nder ${WEEK_LIVE_MIN} live calls taken last week (only took ${c[3]} live call${c[3] === 1 ? '' : 's'}, week of ${label(weeks[3])}) and behind this week: ${c[4]} live call${c[4] === 1 ? '' : 's'} through ${throughLabel}, where ${WEEK_LIVE_MIN} a week needs ${bar} by now.`);
  else parts.push(`This week so far: ${c[4]} live call${c[4] === 1 ? '' : 's'} through ${throughLabel}.`);
  return parts.join(' ');
};
const actionFor = (name) => `Check ${name}'s call volume this week. If it's also low:\n`
  + `1. Calendar priority may be too low: adjust ${name}'s calendar priority.\n`
  + `2. Availability slots may be too few: open up more slots for ${name} this week.`;
const metricsFor = (c, why) => ({
  weeks: [...weeks, thisWeek], live_calls: c, red_weeks: why.redCount, chronic: why.chronic, recent: why.recent,
  this_week_bar: bar, data_through: lastDay,
});

const openFor = new Map(openRows.filter((r) => r.alert_type === ALERT_TYPE && OPEN.includes(r.status)).map((r) => [r.who_key, r]));
const clear = (row, why, metrics) => plan.updates.push({ id: row.id, set: {
  status: 'Resolved', still_a_problem: `Cleared ${runDate}: ${why}`, date_resolved: runDate, resolved_by: 'Cleared on its own',
  ...(metrics ? { metrics } : {}),
} });

const active = new Map([...live].filter(([, v]) => v.who.status === 'active'));
for (const [key, row] of openFor) {
  if (active.has(key)) continue;
  const st = roster.find((r) => r.rep_id === key)?.status;
  clear(row, st === 'ramping' ? 'marked ramping' : 'no longer an active closer');
  openFor.delete(key);
}

plan.run.held = [];
for (const [key, { who, counts: c }] of active) {
  const red = c.slice(0, 4).map((v) => v < WEEK_LIVE_MIN);
  const redCount = red.filter(Boolean).length;
  const chronic = redCount >= CHRONIC_WEEKS;
  const lastRed = red[3];
  const recent = lastRed && workdays > 0 && c[4] < bar;
  const why = { redCount, chronic, recent };
  const row = openFor.get(key);
  if (chronic || recent) {
    if (row) {
      plan.updates.push({ id: row.id, set: {
        last_seen: runDate, detail: detailFor(c, why), still_a_problem: `Yes, ${runDate}`, metrics: metricsFor(c, why),
      } });
    } else {
      plan.inserts.push({
        id: `${ALERT_TYPE}:${key}:${runDate}`,
        alert_type: ALERT_TYPE, alert_label: ALERT_LABEL, role: 'Closer', who: who.name, who_key: key,
        period: null, first_seen: runDate, last_seen: runDate,
        detail: detailFor(c, why), suggested_action: actionFor(who.name), priority: PRIORITY,
        source: 'EOD data (Supabase eod.closer_day_final)', source_url: EOD_TABLE_URL,
        still_a_problem: `Yes, ${runDate}`, status: 'Open', metrics: metricsFor(c, why),
      });
    }
  } else if (row) {
    // Monday: no workday of this week has finished, so a closer red last week can't be judged yet.
    if (lastRed && workdays === 0) { plan.run.held.push(who.name); continue; }
    const reason = lastRed
      ? `on track this week, ${c[4]} live calls through ${throughLabel}`
      : `${c[3]} live calls last week, under ${WEEK_LIVE_MIN} in ${redCount} of the last 4`;
    clear(row, reason, metricsFor(c, why));
  }
}
plan.run.flagged = plan.inserts.length + plan.updates.filter((u) => u.set.last_seen).length;
plan.run.closers_checked = active.size;
console.log(JSON.stringify(plan, null, 2));
