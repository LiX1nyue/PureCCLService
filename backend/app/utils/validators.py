"""名称与参数校验。"""

from __future__ import annotations

import re

from .exceptions import BadRequestError

_NAME_RE = re.compile(r"^[A-Za-z0-9._-]+$")


def _validate_component(value: str | None, label: str) -> str:
    if not isinstance(value, str) or not value:
        raise BadRequestError(f"{label}不能为空")
    if len(value) > 128:
        raise BadRequestError(f"{label}长度不能超过 128")
    if value in {".", ".."} or not _NAME_RE.fullmatch(value):
        raise BadRequestError(f"{label}仅允许字母、数字、点、下划线和连字符")
    return value


def validate_algorithm_name(name: str | None) -> str:
    return _validate_component(name, "算法名")


def validate_version(version: str | None) -> str:
    return _validate_component(version, "版本号")


def validate_flow_name(flow_name: str | None) -> str:
    return _validate_component(flow_name, "流文件名")
