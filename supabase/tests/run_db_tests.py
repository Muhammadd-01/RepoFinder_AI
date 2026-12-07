r"""Runs the pgTAP files in supabase/tests against the database in SUPABASE_DB_URL.

Docker isn't needed: each test file runs in its own transaction and rolls back.
Use a development project, not production.

    .venv\Scripts\python supabase\tests\run_db_tests.py
"""

import re
import sys
from pathlib import Path

import psycopg

ROOT = Path(__file__).resolve().parents[2]
TESTS = Path(__file__).resolve().parent


def db_url() -> str:
    for name in (".env.local", ".env"):
        path = ROOT / name
        if path.exists():
            for line in path.read_text(encoding="utf-8").splitlines():
                m = re.match(r"^\s*SUPABASE_DB_URL\s*=\s*(.+?)\s*$", line)
                if m and m.group(1):
                    return m.group(1).strip("\"'")
    sys.exit("SUPABASE_DB_URL is not set in .env.local")


def run_file(conn: psycopg.Connection, path: Path) -> tuple[int, int]:
    lines: list[str] = []
    with conn.cursor() as cur:
        cur.execute(path.read_text(encoding="utf-8"))
        while True:
            if cur.description:
                lines.extend(str(row[0]) for row in cur.fetchall() if row and row[0] is not None)
            if not cur.nextset():
                break
    tap = "\n".join(lines)
    print(f"# {path.name}\n{tap}\n")
    failed = len(re.findall(r"^not ok", tap, re.M))
    passed = len(re.findall(r"^ok", tap, re.M))
    if "Looks like" in tap and failed == 0:  # plan mismatch
        failed += 1
    return passed, failed


def main() -> int:
    files = sorted(TESTS.glob("*.test.sql"))
    total_pass = total_fail = 0
    with psycopg.connect(db_url(), autocommit=True, prepare_threshold=None) as conn:
        for path in files:
            try:
                p, f = run_file(conn, path)
            except psycopg.Error as exc:
                print(f"# {path.name} errored: {exc}")
                conn.execute("rollback")
                p, f = 0, 1
            total_pass += p
            total_fail += f
    print(f"{total_pass} passed, {total_fail} failed")
    return 1 if total_fail else 0


if __name__ == "__main__":
    sys.exit(main())
