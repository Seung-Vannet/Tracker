"""Thin SQLite helper — no ORM, plain sqlite3."""
import sqlite3, os
from pathlib import Path

DB_PATH  = Path(__file__).parent / "tracker.db"
SQL_PATH = Path(__file__).parent / "schema.sql"


def _connect() -> sqlite3.Connection:
    con = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA journal_mode=WAL")
    con.execute("PRAGMA foreign_keys=ON")
    return con


# Module-level single connection (fine for a local single-process server)
_con: sqlite3.Connection | None = None


def get_con() -> sqlite3.Connection:
    global _con
    if _con is None:
        _con = _connect()
    return _con


def init_db() -> None:
    """Create tables (idempotent)."""
    con = get_con()
    con.executescript(SQL_PATH.read_text())
    con.commit()
