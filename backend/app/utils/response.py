"""统一响应格式。"""

from __future__ import annotations

from typing import Any

from flask import jsonify


def ok(data: Any):
    return jsonify({"code": 0, "message": "ok", "data": data})


def fail(message: str, detail: dict[str, Any] | None = None, status_code: int = 500):
    return (
        jsonify(
            {
                "code": 1,
                "message": message,
                "detail": detail or {},
            }
        ),
        status_code,
    )
