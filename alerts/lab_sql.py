#!/usr/bin/env python3
"""SQL for the Jay alerts runs' writes to SMB Lab (Sheila, Dec 10, 2026: mgr_alerts and mgr_runs moved off setter-data and
now live in lab.* in the call-reviewer project). Plain Python, no network calls.

The run sends each file this writes with the SMB Lab connector's smb_lab_sql (sql = the file's exact contents), one call
per file, in the order printed. Values go in as JSON and Postgres types them from the table itself
(jsonb_populate_record[set]), so dates, jsonb metrics and nulls come out exactly as the old REST writes did.

  python3 alerts/lab_sql.py updates <jay.json|plan.json> <out_dir> <now ISO>   one file per update: UPDATE ... WHERE id
  python3 alerts/lab_sql.py inserts <plan.json> <out_dir> <now ISO>            one file: INSERT ... ON CONFLICT (id) DO NOTHING
  python3 alerts/lab_sql.py run <run.json> <out_dir>                           one file: the mgr_runs row
  python3 alerts/lab_sql.py unwrap <alerts_raw.json> <alerts.json>             read answer -> plain array of rows

Reads go through the call-reviewer Management API read-only endpoint with alerts/q_alerts.json (json_agg, so timestamps
come out as "2026-12-09T12:32:07+00:00", the same as the old setter-data REST reads); unwrap turns [{"rows":[...]}]
into the plain array alerts/sheet.mjs and the alert scripts expect, and stops on an error answer.

jay.json / plan.json "updates": [{ id, set: {columns} }] (each gets "updated_at": now).
plan.json "inserts": [rows]. run.json: one object with the mgr_runs columns (no id; run_at defaults to now).
Each file returns the ids (or run id) it wrote, so the run can check the count before going on. A retried insert
changes nothing (ON CONFLICT DO NOTHING), and an update sets the same values again, so nothing happens twice.
"""
import json
import os
import sys

TAG = '$mgr$'
ALERTS = 'lab.mgr_alerts'


def lit(obj):
    s = json.dumps(obj, ensure_ascii=False, default=str)
    if TAG in s:
        sys.exit(f'value contains {TAG}')
    return f'{TAG}{s}{TAG}::jsonb'


def write(out_dir, name, sql):
    os.makedirs(out_dir, exist_ok=True)
    p = os.path.abspath(os.path.join(out_dir, name))
    with open(p, 'w') as f:
        f.write(sql)
    print(p)


def main():
    if len(sys.argv) < 4:
        sys.exit(__doc__)
    mode, src, out = sys.argv[1:4]
    data = json.load(open(src))
    if mode == 'unwrap':
        if not (isinstance(data, list) and data and isinstance(data[0], dict) and 'rows' in data[0]):
            sys.exit(f'read failed: {json.dumps(data)[:300]}')
        rows = data[0]['rows'] or []
        json.dump(rows, open(out, 'w'))
        print(f'{len(rows)} rows -> {out}')
        return
    if mode == 'updates':
        now = sys.argv[4]
        ups = data['updates'] if isinstance(data, dict) else data
        for i, u in enumerate(ups):
            st = dict(u['set'], updated_at=now)
            cols = [c for c in st if c != 'id']
            sql = (f"update {ALERTS} t set ({', '.join(cols)}) =\n"
                   f"  (select {', '.join(cols)} from jsonb_populate_record(null::{ALERTS}, {lit(st)}))\n"
                   f"where t.id = {lit(u['id'])} #>> '{{}}'\nreturning t.id;\n")
            write(out, f'update_{i:02d}.sql', sql)
    elif mode == 'inserts':
        now = sys.argv[4]
        rows = data['inserts'] if isinstance(data, dict) else data
        if not rows:
            print('no inserts'); return
        cols = []
        for r in rows:
            for c in r:
                if c not in cols: cols.append(c)
        rows = [dict(r, created_at=r.get('created_at') or now, updated_at=now) for r in rows]
        for c in ('created_at', 'updated_at'):
            if c not in cols: cols.append(c)
        sql = (f"insert into {ALERTS} ({', '.join(cols)})\n"
               f"select {', '.join(cols)} from jsonb_populate_recordset(null::{ALERTS}, {lit(rows)})\n"
               f"on conflict (id) do nothing\nreturning id;\n")
        write(out, 'inserts.sql', sql)
    elif mode == 'run':
        cols = [c for c in data if c != 'id']
        sql = (f"insert into lab.mgr_runs ({', '.join(cols)})\n"
               f"select {', '.join(cols)} from jsonb_populate_record(null::lab.mgr_runs, {lit(data)})\nreturning id;\n")
        write(out, 'run.sql', sql)
    else:
        sys.exit(__doc__)


if __name__ == '__main__':
    main()
