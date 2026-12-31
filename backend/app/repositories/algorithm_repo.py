"""算法映射的 SQLite 数据访问（一个名称对应一个算法）。"""

from __future__ import annotations

import sqlite3

from .db import connection, execute_write


def create_algorithm(
    *,
    name: str,
    pureccl_algorithm: str,
    uid: str,
    workspace: str,
    source_path: str,
    compiled_path: str,
    updated_at: str,
) -> bool:
    def operation(db) -> bool:
        try:
            db.execute(
                """
                INSERT INTO algorithms (
                    name, pureccl_algorithm, uid, workspace,
                    source_path, compiled_path, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    name,
                    pureccl_algorithm,
                    uid,
                    workspace,
                    source_path,
                    compiled_path,
                    updated_at,
                ),
            )
        except sqlite3.IntegrityError:
            return False
        return True

    return execute_write(operation)


def get_algorithm(name: str) -> dict | None:
    with connection() as db:
        row = db.execute(
            """
            SELECT id, name, pureccl_algorithm, uid, workspace,
                   source_path, compiled_path, updated_at
            FROM algorithms
            WHERE name = ?
            """,
            (name,),
        ).fetchone()
    return dict(row) if row is not None else None


def list_algorithms() -> list[dict]:
    with connection() as db:
        rows = db.execute(
            """
            SELECT name, updated_at
            FROM algorithms
            ORDER BY name
            """
        ).fetchall()
    return [dict(row) for row in rows]
