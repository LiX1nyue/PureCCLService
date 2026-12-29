"""流文件元数据的 SQLite 数据访问。"""

from __future__ import annotations

import sqlite3

from .db import connection, execute_write


def create_flow(
    *,
    name: str,
    algorithm: str,
    version: str,
    input_name: str = "",
    params_json: str,
    directory: str,
    created_at: str,
    size: int,
) -> bool:
    def operation(db) -> bool:
        try:
            db.execute(
                """
                INSERT INTO flows (
                    name, algorithm, version, input_name, params_json,
                    directory, created_at, size
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    name,
                    algorithm,
                    version,
                    input_name,
                    params_json,
                    directory,
                    created_at,
                    size,
                ),
            )
        except sqlite3.IntegrityError:
            return False
        return True

    return execute_write(operation)


def delete_flow(name: str) -> None:
    def operation(db) -> None:
        db.execute("DELETE FROM flows WHERE name = ?", (name,))

    execute_write(operation)


def get_flow(name: str) -> dict | None:
    with connection() as db:
        row = db.execute(
            """
            SELECT id, name, algorithm, version, input_name, params_json,
                   directory, created_at, size
            FROM flows
            WHERE name = ?
            """,
            (name,),
        ).fetchone()
    return dict(row) if row is not None else None


def list_flows() -> list[dict]:
    with connection() as db:
        rows = db.execute(
            """
            SELECT name, algorithm, version, input_name, created_at, size
            FROM flows
            ORDER BY created_at DESC, id DESC
            """
        ).fetchall()
    return [dict(row) for row in rows]
