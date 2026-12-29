"""统一异常处理。"""

from __future__ import annotations

from flask import Flask
from werkzeug.exceptions import HTTPException

from ..utils.exceptions import AppError
from ..utils.response import fail


def register_error_handlers(app: Flask) -> None:
    @app.errorhandler(AppError)
    def handle_app_error(error: AppError):
        return fail(error.message, error.detail, error.status_code)

    @app.errorhandler(HTTPException)
    def handle_http_error(error: HTTPException):
        return fail(
            error.description or error.name,
            {},
            error.code or 500,
        )

    @app.errorhandler(Exception)
    def handle_unexpected_error(error: Exception):
        app.logger.exception("unhandled error: %s", error)
        return fail("服务端内部错误", {}, 500)
