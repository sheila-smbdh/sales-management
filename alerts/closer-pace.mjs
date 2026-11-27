// Closer pace alert (docs/alerts/closer-pace.md).
//
// Usage:
//   node alerts/closer-pace.mjs <scorecard-snapshot.json> [--scorecard-repo <dir>] [--open <open-alerts.json>]
//
// Reads one Monday or Wednesday snapshot committed by the closer-scorecard routine
// (sheila-smbdh/closer-scorecard, data/scorecard-<YYYY-MM-DD>.json) and runs the scorecard's own
// pace code on it, so every number matches the card the closer was sent.
//
// --open is the list of mgr_alerts rows of this alert type that are still Open or In progress
// (a JSON array of rows as stored in Supabase). Without it, every flagged closer is a new alert.
//
// Prints a plan, and changes nothing anywhere:
//   { run, inserts: [rows to add], updates: [{ id, set: {columns to change} }] }
// Writing the plan to Supabase and the Sheet is a separate, approved step.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const ALERT_TYPE = 'closer_pace';
export const ALERT_LABEL = 'Off pace (20% or less of goal to date)';
// Fires when cash collected month to date is at or below this share of the card's goal to date
// (Sheila, Nov 27, 2026).
export const THRESHOLD = 0.2;
export const PRIORITY = 'Medium';
const EDITIONS = ['monday', 'wednesday']; // the monthly (1st) edition does not trigger this alert
const OPEN = ['Open', 'In progress'];

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : null; };
const snapshotPath = args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
if (!snapshotPath) {
  console.error('usage: node alerts/closer-pace.mjs <scorecard-snapshot.json> [--scorecard-repo <dir>] [--open <open-alerts.json>]');
  process.exit(1);
}
const repo = path.resolve(opt('--scorecard-repo') ?? path.join(path.dirname(snapshotPath), '..'));
const openRows = opt('--open') ? JSON.parse(fs.readFileSync(opt('--open'), 'utf8')) : [];

const { closerMetrics, withTeam, cardEdition } = await import(pathToFileURL(path.join(repo, 'src/metrics.mjs')).href);
const { monthWeeks, daysIn } = await import(pathToFileURL(path.join(repo, 'src/targets.mjs')).href);

const data = JSON.parse(fs.readFileSync(snapshotPath, 'utf8'));
const edition = EDITIONS.find((e) => data.editions?.[e]);
const cardDate = path.basename(snapshotPath).match(/(\d{4}-\d{2}-\d{2})/)?.[1];
if (!cardDate) throw new Error(`no date in snapshot file name: ${snapshotPath}`);

const plan = { run: { alert_type: ALERT_TYPE, snapshot: path.basename(snapshotPath), card_date: cardDate, edition: edition ?? null }, inserts: [], updates: [] };
if (!edition) {
  plan.run.skipped = 'not a Monday or Wednesday snapshot';
  console.log(JSON.stringify(plan, null, 2));
  process.exit(0);
}

// The routine commits every snapshot; its commit message says "not sent" when the cards did not go out.
let sent = true;
try {
  const msg = execFileSync('git', ['-C', repo, 'log', '-1', '--format=%s', '--', path.relative(repo, path.resolve(snapshotPath))], { encoding: 'utf8' });
  if (/not sent/i.test(msg)) sent = false;
} catch { /* not a git checkout: assume sent */ }
plan.run.cards_sent = sent;

const all = data.closers.map((c) => closerMetrics(data, c, edition));
withTeam(all);
const ed = cardEdition(data, edition);
const month = `${cardDate.slice(0, 4)}-${ed.through_key.slice(0, 2)}`;
const throughLabel = new Date(`${cardDate.slice(0, 4)}-${ed.through_key}T12:00:00Z`)
  .toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
const money = (v) => `$${Math.round(v ?? 0).toLocaleString('en-US')}`;
const pct = (r) => `${Math.round(r * 100)}%`;

const detailFor = (m) => {
  const c = m.cash;
  return `At ${pct(c.paceRatio)} of goal to date on the ${edition === 'monday' ? 'Monday' : 'Wednesday'} scorecard: `
    + `${money(c.value)} collected vs ${money(c.expected)} expected through ${throughLabel} `
    + `(month goal ${money(c.monthTarget)}; ${m.closes.actual} of ${c.closesTarget} closes).`
    + (sent ? '' : ' This scorecard was calculated but not sent.');
};
const actionFor = (name, m) => `Find out why ${name} is off pace, then DM ${name} what you found so they know you read the scorecard.\n`
  + `1. Check ${name}'s pipeline on the Pipeline Review (Friday report). Is it small for this point in the month?\n`
  + `2. Healthy pipeline but not closing: help ${name} push open deals to close.\n`
  + `3. Small pipeline: find out why. Low call volume? Not pulling enough from old pipeline? `
  + `Re-engagements not converting, or not responding to them? A team-wide lead quality problem?`;
const metricsFor = (m) => ({
  cash: m.cash.value ?? 0, goal_to_date: Math.round(m.cash.expected), pace_ratio: Number(m.cash.paceRatio.toFixed(4)),
  month_goal: m.cash.monthTarget, closes: m.closes.actual, closes_target: m.cash.closesTarget,
  through: `${cardDate.slice(0, 4)}-${ed.through_key}`, edition, card_sent: sent,
});

const byCloser = new Map(all.filter((m) => m.cash.expected != null && m.cash.paceRatio != null).map((m) => [m.closer.key, m]));
const openFor = new Map(openRows.filter((r) => r.alert_type === ALERT_TYPE && OPEN.includes(r.status)).map((r) => [r.who_key, r]));

// Open alerts from an earlier month close: the new month starts at zero against a new goal
for (const [key, row] of openFor) {
  if (row.period === month) continue;
  plan.updates.push({ id: row.id, set: {
    status: 'Resolved', still_a_problem: `Cleared ${cardDate}: month ended`, date_resolved: cardDate, resolved_by: 'Cleared on its own',
  } });
  openFor.delete(key);
}

// Someone no longer on the scorecard (left the company): nothing left to check
const onCard = new Set(data.closers.map((c) => c.key));
for (const [key, row] of openFor) {
  if (onCard.has(key)) continue;
  plan.updates.push({ id: row.id, set: {
    status: 'Resolved', still_a_problem: `Cleared ${cardDate}: no longer on the scorecard`, date_resolved: cardDate, resolved_by: 'Cleared on its own',
  } });
  openFor.delete(key);
}

// Week 1 is skipped (Sheila, Nov 27, 2026): a card whose window ends inside the month's first
// scorecard week flags everyone who hasn't collected yet. Month-end and roster clears above still run.
const [yy, mm] = month.split('-').map(Number);
const week1End = monthWeeks(yy, mm - 1, daysIn(month))[0].end;
if (Number(ed.through_key.slice(3)) <= week1End) {
  plan.run.skipped = `card ends ${ed.through_key}, inside week 1 (through day ${week1End})`;
  byCloser.clear();
}

for (const [key, m] of byCloser) {
  const flagged = m.cash.paceRatio <= THRESHOLD;
  const row = openFor.get(key);
  if (flagged && row) {
    plan.updates.push({ id: row.id, set: {
      last_seen: cardDate, detail: detailFor(m), still_a_problem: `Yes, ${cardDate}`, metrics: metricsFor(m),
    } });
  } else if (flagged) {
    plan.inserts.push({
      id: `${ALERT_TYPE}:${key}:${cardDate}`,
      alert_type: ALERT_TYPE, alert_label: ALERT_LABEL, role: 'Closer', who: m.closer.short, who_key: key,
      period: month, first_seen: cardDate, last_seen: cardDate,
      detail: detailFor(m), suggested_action: actionFor(m.closer.short, m), priority: PRIORITY,
      source: `Closer scorecard, ${edition} ${cardDate}`,
      source_url: `https://github.com/sheila-smbdh/closer-scorecard/blob/main/data/${path.basename(snapshotPath)}`,
      still_a_problem: `Yes, ${cardDate}`, status: 'Open', metrics: metricsFor(m),
    });
  } else if (row) {
    plan.updates.push({ id: row.id, set: {
      status: 'Resolved', still_a_problem: `Cleared ${cardDate}: at ${pct(m.cash.paceRatio)} of goal to date`,
      date_resolved: cardDate, resolved_by: 'Cleared on its own', metrics: metricsFor(m),
    } });
  }
}
plan.run.flagged = plan.inserts.length + plan.updates.filter((u) => u.set.last_seen).length;
plan.run.closers_checked = byCloser.size;
console.log(JSON.stringify(plan, null, 2));
