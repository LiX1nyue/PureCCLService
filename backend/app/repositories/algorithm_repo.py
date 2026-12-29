"""算法版本映射的 SQLite 数据访问。"""

from __future__ import annotations

from .db import connection, execute_write


def upsert_algorithm(
    *,
    name: str,
    version: str,
    pureccl_algorithm: str,
    pureccl_version: str,
    uid: str,
    workspace: str,
    source_path: str,
    compiled_path: str,
    updated_at: str,
) -> None:
    def operation(db) -> None:
        db.execute(
            """
            INSERT INTO algorithm_versions (
                name, version, pureccl_algorithm, pureccl_version, uid,
                workspace, source_path, compiled_path, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(name, version) DO UPDATE SET
                pureccl_algorithm = excluded.pureccl_algorithm,
                pureccl_version = excluded.pureccl_version,
                uid = excluded.uid,
                workspace = excluded.workspace,
                source_path = excluded.source_path,
                compiled_path = excluded.compiled_path,
                updated_at = excluded.updated_at
            """,
            (
                name,
                version,
                pureccl_algorithm,
                pureccl_version,
                uid,
                workspace,
                source_path,
                compiled_path,
                updated_at,
            ),
        )

    execute_write(operation)


def get_algorithm(name: str, version: str) -> dict | None:
    with connection() as db:
        row = db.execute(
            """
            SELECT id, name, version, pureccl_algorithm, pureccl_version,
                   uid, workspace, source_path, compiled_path, updated_at
            FROM algorithm_versions
            WHERE name = ? AND version = ?
            """,
            (name, version),
        ).fetchone()
    return dict(row) if row is not None else None


def list_algorithms() -> list[dict]:
    with connection() as db:
        rows = db.execute(
            """
            SELECT name, version, updated_at
            FROM algorithm_versions
            ORDER BY name, version
            """
        ).fetchall()
    return [dict(row) for row in rows]
