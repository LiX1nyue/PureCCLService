"""input.json 文件元数据的 SQLite 数据访问。"""

from __future__ import annotations

from .db import connection, execute_write


def upsert_input(
    *,
    name: str,
    path: str,
    size: int,
    created_at: str,
    updated_at: str,
) -> None:
    def operation(db) -> None:
        db.execute(
            """
            INSERT INTO inputs (name, path, size, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(name) DO UPDATE SET
                path = excluded.path,
                size = excluded.size,
                updated_at = excluded.updated_at
            """,
            (name, path, size, created_at, updated_at),
        )

    execute_write(operation)


def get_input(name: str) -> dict | None:
    with connection() as db:
        row = db.execute(
            """
            SELECT id, name, path, size, created_at, updated_at
            FROM inputs
            WHERE name = ?
            """,
            (name,),
        ).fetchone()
    return dict(row) if row is not None else None


def list_inputs() -> list[dict]:
    with connection() as db:
        rows = db.execute(
            """
            SELECT name, size, created_at, updated_at
            FROM inputs
            ORDER BY updated_at DESC, id DESC
            """
        ).fetchall()
    return [dict(row) for row in rows]
