"""SQLite 连接与表结构初始化。"""

from __future__ import annotations

import sqlite3
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Callable, Iterator, TypeVar

from flask import current_app

T = TypeVar("T")

SCHEMA_SQL = """
CREATE TABLE IF NOT EXISTS algorithms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    pureccl_algorithm TEXT NOT NULL,
    uid TEXT NOT NULL,
    workspace TEXT NOT NULL,
    source_path TEXT NOT NULL,
    compiled_path TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS inputs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    path TEXT NOT NULL,
    size INTEGER NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS flows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    algorithm TEXT NOT NULL,
    input_name TEXT NOT NULL DEFAULT '',
    params_json TEXT NOT NULL,
    directory TEXT NOT NULL,
    created_at TEXT NOT NULL,
    size INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_flows_created_at ON flows(created_at DESC);
"""


def _connect() -> sqlite3.Connection:
    path = Path(current_app.config["DB_PATH"])
    path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(str(path), timeout=10.0)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA busy_timeout = 5000")
    connection.execute("PRAGMA foreign_keys = ON")
    return connection


def init_db() -> None:
    connection = _connect()
    try:
        connection.execute("PRAGMA journal_mode = WAL")
        connection.executescript(SCHEMA_SQL)

        tables = {
            row[0]
            for row in connection.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table'"
            ).fetchall()
        }
        if "algorithm_versions" in tables:
            # 旧版多版本表：每个算法名只保留最新一条记录后移除版本表
            connection.execute(
                """
                INSERT OR IGNORE INTO algorithms (
                    name, pureccl_algorithm, uid, workspace,
                    source_path, compiled_path, updated_at
                )
                SELECT av.name, av.pureccl_algorithm, av.uid, av.workspace,
                       av.source_path, av.compiled_path, av.updated_at
                FROM algorithm_versions AS av
                JOIN (
                    SELECT name, MAX(id) AS id
                    FROM algorithm_versions
                    GROUP BY name
                ) AS latest ON av.id = latest.id
                """
            )
            connection.execute("DROP TABLE algorithm_versions")

        flow_columns = {
            row[1] for row in connection.execute("PRAGMA table_info(flows)").fetchall()
        }
        if "input_name" not in flow_columns:
            connection.execute(
                "ALTER TABLE flows ADD COLUMN input_name TEXT NOT NULL DEFAULT ''"
            )
        if "version" in flow_columns:
            connection.execute("ALTER TABLE flows DROP COLUMN version")
        connection.commit()
    finally:
        connection.close()


@contextmanager
def connection(write: bool = False) -> Iterator[sqlite3.Connection]:
    db = _connect()
    try:
        yield db
        if write:
            db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def execute_write(operation: Callable[[sqlite3.Connection], T]) -> T:
    """执行短写事务；SQLite 自身串行化，繁忙时做有限重试。"""
    for attempt in range(3):
        try:
            with connection(write=True) as db:
                return operation(db)
        except sqlite3.OperationalError as exc:
            message = str(exc).lower()
            if (
                ("locked" in message or "busy" in message)
                and attempt < 2
            ):
                time.sleep(0.05 * (attempt + 1))
                continue
            raise
    raise RuntimeError("unreachable")
