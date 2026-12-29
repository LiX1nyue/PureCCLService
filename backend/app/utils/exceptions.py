"""统一业务异常。"""

from __future__ import annotations

from typing import Any


class AppError(Exception):
    status_code = 500
    default_message = "服务端内部错误"

    def __init__(
        self,
        message: str | None = None,
        detail: dict[str, Any] | None = None,
        status_code: int | None = None,
    ) -> None:
        self.message = message or self.default_message
        self.detail = detail or {}
        if status_code is not None:
            self.status_code = status_code
        super().__init__(self.message)


class BadRequestError(AppError):
    status_code = 400
    default_message = "请求参数错误"


class NotFoundError(AppError):
    status_code = 404
    default_message = "资源不存在"


class ConflictError(AppError):
    status_code = 409
    default_message = "资源冲突"


class UnprocessableError(AppError):
    status_code = 422
    default_message = "处理失败"
