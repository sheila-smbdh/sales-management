// Closer short on calls (docs/alerts/closer-calls-low.md).
//
// Usage:
//   node alerts/closer-calls-low.mjs <brief-date YYYY-MM-DD> <card-file> [--open <open-alerts.json>] [--source-url <slack permalink>]
//
// <card-file> holds the "CALLS PER CLOSER" card from that day's Daily Sales Brief thread in
// #sales-leadership (posted by Augustus from zain-smbdh/growth-pacing). It can be the card's image URL
// (https://growth-pacing.vercel.app/api/chart/card?t=weekly&p=...), the reply text containing it, or
// the already-decoded JSON { weeks, rows: [[name, [5 counts], ramping], ...] }. Reading the card itself
// means every number matches what the brief showed (growth-pacing lib/brief/cro/model.ts builds it).
//
// --open is the list of mgr_alerts rows of this alert type that are still Open or In progress.
//
// Prints a plan, and changes nothing anywhere:
//   { run, inserts: [rows to add], updates: [{ id, set: {columns to change} }] }

import fs from 'node:fs';

export const ALERT_TYPE = 'closer_calls_low';
export const ALERT_LABEL = 'Short on calls (under 15 a week)';
export const PRIORITY = 'Medium';
// growth-pacing's WEEK_CALLS_MIN: the card colors a finished week red under this (lib/brief/cro/model.ts).
export const WEEK_CALLS_MIN = 15;
// Red in at least this many of the last four finished weeks (Sheila, Nov 27, 2026: matches the brief's
// "under 15 in three of the last four weeks").
export const CHRONIC_WEEKS = 3;
// "This week" only counts from Thursday's brief on: earlier, the week's calendar isn't filled yet
// (Sheila, Nov 27, 2026). 0 = Sunday.
const THIS_WEEK_FROM_WEEKDAY = 4;
const OPEN = ['Open', 'In progress'];

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const pos = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
const [briefDate, cardPath] = pos;
if (!/^\d{4}-\d{2}-\d{2}$/.test(briefDate ?? '') || !cardPath) {
  console.error('usage: node alerts/closer-calls-low.mjs <brief-date YYYY-MM-DD> <card-file> [--open <open.json>] [--source-url <url>]');
  process.exit(1);
}
const openRows = opt('--open') ? JSON.parse(fs.readFileSync(opt('--open'), 'utf8')) : [];
const sourceUrl = opt('--source-url');

export function decodeCard(text) {
  const t = text.trim();
  if (t.startsWith('{')) return JSON.parse(t);
  const m = t.match(/[?&]t=weekly&p=([A-Za-z0-9_-]+)/) ?? t.match(/[?&]p=([A-Za-z0-9_-]+)/);
  if (!m) throw new Error('no CALLS PER CLOSER card (t=weekly&p=...) found');
  return JSON.parse(Buffer.from(m[1], 'base64url').toString('utf8'));
}

const card = decodeCard(fs.readFileSync(cardPath, 'utf8'));
if (!Array.isArray(card.weeks) || card.weeks.length !== 5 || !Array.isArray(card.rows)) throw new Error('unexpected card shape');

const day = new Date(`${briefDate}T12:00:00Z`);
const weekday = day.getUTCDay();
const readThisWeek = weekday >= THIS_WEEK_FROM_WEEKDAY;
const dayLabel = day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const whoKey = (name) => name.replace(/\s+/g, '');
const past = card.weeks.slice(0, 4);

const plan = {
  run: { alert_type: ALERT_TYPE, brief_date: briefDate, weeks: card.weeks, reads_this_week: readThisWeek },
  inserts: [], updates: [],
};

const detailFor = (name, c, why) => {
  const parts = [];
  if (why.chronic) parts.push(`Under ${WEEK_CALLS_MIN} calls in ${why.redCount} of the last 4 weeks (${past.map((w, i) => `${w}: ${c[i]}`).join(', ')}).`);
  if (why.recent) parts.push(`Under ${WEEK_CALLS_MIN} last week (${c[3]}, week of ${past[3]}) and ${c[4]} on the calendar this week.`);
  else parts.push(`This week so far: ${c[4]} on the calendar.`);
  return `${parts.join(' ')} We want ${WEEK_CALLS_MIN} to 25 a week. From the Daily Sales Brief, ${dayLabel}.`;
};
const actionFor = (name) => `Check ${name}'s call volume this week. If it's also low:\n`
  + `1. Calendar priority may be too low: adjust ${name}'s calendar priority.\n`
  + `2. Availability slots may be too few: open up more slots for ${name} this week.`;
const metricsFor = (c, why) => ({
  weeks: card.weeks, counts: c, red_weeks: why.redCount, chronic: why.chronic, recent: why.recent, brief_date: briefDate,
});

const rows = new Map(card.rows.map(([name, counts, ramp]) => [whoKey(name), { name, counts, ramp: Boolean(ramp) }]));
const openFor = new Map(openRows.filter((r) => r.alert_type === ALERT_TYPE && OPEN.includes(r.status)).map((r) => [r.who_key, r]));

const clear = (row, why, metrics) => plan.updates.push({ id: row.id, set: {
  status: 'Resolved', still_a_problem: `Cleared ${briefDate}: ${why}`, date_resolved: briefDate, resolved_by: 'Cleared on its own',
  ...(metrics ? { metrics } : {}),
} });

for (const [key, row] of openFor) {
  const r = rows.get(key);
  if (!r) { clear(row, 'no longer on the Calls per Closer card'); openFor.delete(key); }
  else if (r.ramp) { clear(row, 'marked ramping'); openFor.delete(key); }
}

plan.run.held = [];
for (const [key, { name, counts: c, ramp }] of rows) {
  if (ramp) continue;
  const red = c.slice(0, 4).map((v) => v < WEEK_CALLS_MIN);
  const redCount = red.filter(Boolean).length;
  const chronic = redCount >= CHRONIC_WEEKS;
  const lastRed = red[3];
  const recent = lastRed && readThisWeek && c[4] < WEEK_CALLS_MIN;
  const why = { redCount, chronic, recent };
  const row = openFor.get(key);
  if (chronic || recent) {
    if (row) {
      plan.updates.push({ id: row.id, set: {
        last_seen: briefDate, detail: detailFor(name, c, why), still_a_problem: `Yes, ${briefDate}`, metrics: metricsFor(c, why),
      } });
    } else {
      plan.inserts.push({
        id: `${ALERT_TYPE}:${key}:${briefDate}`,
        alert_type: ALERT_TYPE, alert_label: ALERT_LABEL, role: 'Closer', who: name, who_key: key,
        period: null, first_seen: briefDate, last_seen: briefDate,
        detail: detailFor(name, c, why), suggested_action: actionFor(name), priority: PRIORITY,
        source: `Daily Sales Brief, ${dayLabel}`, source_url: sourceUrl ?? null,
        still_a_problem: `Yes, ${briefDate}`, status: 'Open', metrics: metricsFor(c, why),
      });
    }
  } else if (row) {
    // Monday to Wednesday, a closer who was red last week can't be judged on this week yet: leave the row as is.
    if (lastRed && !readThisWeek) { plan.run.held.push(name); continue; }
    const reason = lastRed
      ? `${c[4]} calls on the calendar this week`
      : `${c[3]} calls last week, under ${WEEK_CALLS_MIN} in ${redCount} of the last 4`;
    clear(row, reason, metricsFor(c, why));
  }
}
plan.run.flagged = plan.inserts.length + plan.updates.filter((u) => u.set.last_seen).length;
plan.run.closers_checked = [...rows.values()].filter((r) => !r.ramp).length;
console.log(JSON.stringify(plan, null, 2));
