-- Proposed tables for Jay's management tracker, in the setter-data project (suoblmuvrmyfmuvlhqce).
-- NOT CREATED YET. Waiting on Sheila's approval; someone with SQL access runs this in the
-- Supabase SQL editor (the session's keys can't run DDL).

-- One row per problem (docs/alerts/*.md). Columns mirror the Closers/Setters tabs of
-- "Jay's Daily Action Tracker v2"; Repeats and Days open are calculated in the Sheet.
create table if not exists public.mgr_alerts (
  id               text primary key,            -- '<alert_type>:<who_key>:<first_seen>', e.g. 'closer_pace:Nick:2026-11-09'
  alert_type       text not null,               -- e.g. 'closer_pace'
  alert_label      text not null,               -- what the Sheet shows in "Alert type"
  role             text not null check (role in ('Closer', 'Setter')),
  who              text not null,               -- display name
  who_key          text not null,               -- stable key used by the source (closer-scorecard roster key)
  period           text,                        -- month the alert belongs to, 'YYYY-MM', when it has one
  first_seen       date not null,
  last_seen        date not null,
  detail           text not null,
  suggested_action text,
  priority         text check (priority in ('High', 'Medium', 'Low')),
  source           text,
  source_url       text,
  still_a_problem  text,                        -- 'Yes, <date>' or 'Cleared <date>: <why>'
  metrics          jsonb,                       -- the numbers behind the alert
  -- Jay's columns (written from the Sheet, never by an alert run)
  jay_action       text,                        -- "What Jay did"
  jay_notes        text,                        -- "Outcome / notes"
  status           text not null default 'Open' check (status in ('Open', 'In progress', 'Resolved', 'False alarm')),
  -- stamped by the runs
  date_resolved    date,
  resolved_by      text check (resolved_by in ('Jay', 'Cleared on its own')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists mgr_alerts_open_idx on public.mgr_alerts (alert_type, who_key) where status in ('Open', 'In progress');

-- One row per run, so Helen, Zain and Sheila can see what each run looked at and changed.
create table if not exists public.mgr_runs (
  id          bigint generated always as identity primary key,
  run_at      timestamptz not null default now(),
  alert_type  text not null,
  source      text,                             -- e.g. 'scorecard-2026-11-25.json'
  card_sent   boolean,
  inserted    int not null default 0,
  updated     int not null default 0,
  cleared     int not null default 0,
  ok          boolean not null default true,
  notes       text
);

-- RLS on with no policies: only the project's service key (which bypasses RLS) can read or write.
alter table public.mgr_alerts enable row level security;
alter table public.mgr_runs   enable row level security;
