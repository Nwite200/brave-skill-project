#!/usr/bin/env python3
"""Export the local Prisma SQLite database as D1-safe INSERT statements.

`sqlite3 dev.db .dump` cannot be piped into `wrangler d1 execute`: recent CLI
builds emit `unistr()`, which D1 refuses to run ("not authorized to use
function: unistr"). This writes plain INSERTs in foreign-key dependency order
instead, so the rows can be loaded into D1 in one pass.

Usage:
    python3 scripts/d1-export.py [--db prisma/dev.db] [--out prisma/d1/seed.sql]
"""
from __future__ import annotations

import argparse
import sqlite3

IGNORED = ("sqlite_%", "_prisma%")


def table_names(cur: sqlite3.Cursor) -> list[str]:
    rows = cur.execute(
        "SELECT name FROM sqlite_master WHERE type='table' ORDER BY rowid"
    ).fetchall()
    return [
        r[0]
        for r in rows
        if not any(r[0].startswith(p.replace("%", "")) for p in IGNORED)
    ]


def dependency_order(cur: sqlite3.Cursor, tables: list[str]) -> list[str]:
    parents = {t: set() for t in tables}
    for table in tables:
        for fk in cur.execute(f'PRAGMA foreign_key_list("{table}")'):
            parent = fk[2]
            if parent in parents and parent != table:
                parents[table].add(parent)

    order: list[str] = []
    seen: set[str] = set()

    def visit(table: str, stack: tuple[str, ...] = ()) -> None:
        if table in seen or table in stack:
            return
        for parent in sorted(parents[table]):
            visit(parent, stack + (table,))
        seen.add(table)
        order.append(table)

    for table in tables:
        visit(table)
    return order


def literal(value: object) -> str:
    if value is None:
        return "NULL"
    if isinstance(value, (int, float)):
        return str(value)
    if isinstance(value, bytes):
        return "X'" + value.hex() + "'"
    return "'" + str(value).replace("'", "''") + "'"


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--db", default="prisma/dev.db")
    parser.add_argument("--out", default="prisma/d1/seed.sql")
    args = parser.parse_args()

    con = sqlite3.connect(args.db)
    con.row_factory = sqlite3.Row
    cur = con.cursor()

    tables = table_names(cur)
    order = dependency_order(cur, tables)

    lines: list[str] = []
    for table in order:
        columns = [r[1] for r in cur.execute(f'PRAGMA table_info("{table}")')]
        column_sql = ", ".join(f'"{c}"' for c in columns)
        for row in cur.execute(f'SELECT * FROM "{table}"'):
            values = ", ".join(literal(row[c]) for c in columns)
            lines.append(f'INSERT INTO "{table}" ({column_sql}) VALUES ({values});')

    with open(args.out, "w", encoding="utf-8") as handle:
        handle.write("\n".join(lines) + "\n")

    print(f"{len(lines)} rows written to {args.out}")
    print("apply with: npx wrangler d1 execute brave-skill --remote --file=" + args.out)


if __name__ == "__main__":
    main()
