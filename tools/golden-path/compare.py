#!/usr/bin/env python3
"""Compares two copies of Oore's data, from before and after an update.

    compare.py <before.tar.gz> <after.tar.gz>

Fails when the update lost a row, changed one, or broke the database. Values
that change by themselves, such as when a runner was last seen, are listed in
MOVES.
"""
import sqlite3, sys, tarfile, tempfile

# Table to columns that move on a running Oore.
MOVES = {
    "api_tokens": ("last_used_at",),
    "runners": ("capabilities", "last_heartbeat_at", "metrics", "updated_at"),
}


def database(archive):
    folder = tempfile.mkdtemp()
    with tarfile.open(archive) as tar:
        for member in tar.getmembers():
            name = member.name.rsplit("/", 1)[-1]
            if member.isfile() and name.startswith("oore.db"):
                member.name = name
                tar.extract(member, folder, filter="data")
    db = sqlite3.connect(f"{folder}/oore.db")
    db.row_factory = sqlite3.Row
    return db


def tables(db):
    return [r[0] for r in db.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")]


def key(db, table):
    info = db.execute(f'PRAGMA table_info("{table}")').fetchall()
    return [c["name"] for c in sorted(info, key=lambda c: c["pk"]) if c["pk"]] or ["rowid"]


before, after = map(database, sys.argv[1:3])
problems = []
for check in ("integrity_check", "foreign_key_check"):
    found = [tuple(r) for r in after.execute(f"PRAGMA {check}")]
    if found not in ([], [("ok",)]):
        problems.append(f"{check}: {found[:5]}")
rows = 0
kept = set(tables(after))
for table in tables(before):
    keys = key(before, table)
    old = before.execute(f'SELECT {",".join(keys)}, * FROM "{table}"').fetchall()
    if not old:
        continue
    if table not in kept:
        problems.append(f"{table}: gone, with {len(old)} rows")
        continue
    where = " AND ".join(f'"{k}" IS ?' if k != "rowid" else "rowid IS ?" for k in keys)
    for row in old:
        rows += 1
        new = after.execute(f'SELECT * FROM "{table}" WHERE {where}', [row[k] for k in keys]).fetchone()
        if new is None:
            problems.append(f"{table}: lost {[row[k] for k in keys]}")
            continue
        for column in row.keys():
            if column == "rowid" or column in MOVES.get(table, ()):
                continue
            if column not in new.keys():
                problems.append(f"{table}.{column}: gone")
            elif new[column] != row[column]:
                problems.append(f"{table}.{column}: {row[column]!r:.80} is now {new[column]!r:.80}")
versions = [db.execute("SELECT max(version), count(*) FROM _sqlx_migrations").fetchone() for db in (before, after)]
print(f"{rows} rows in {len(tables(before))} tables compared. Last migration {versions[0][0]}, now {versions[1][0]}.")
for problem in sorted(set(problems)):
    print("PROBLEM", problem)
sys.exit(bool(problems))
