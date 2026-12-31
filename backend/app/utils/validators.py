"""名称与参数校验。"""

from __future__ import annotations

import re

from .exceptions import BadRequestError

_NAME_RE = re.compile(r"^[A-Za-z0-9._-]+$")
_ALGORITHM_NAME_RE = re.compile(r"^[A-Za-z0-9._():-]+$")


def _validate_component(
    value: str | None,
    label: str,
    *,
    pattern: re.Pattern[str] = _NAME_RE,
    max_length: int = 128,
) -> str:
    if not isinstance(value, str) or not value:
        raise BadRequestError(f"{label}不能为空")
    if len(value) > max_length:
        raise BadRequestError(f"{label}长度不能超过 {max_length}")
    if value in {".", ".."} or not pattern.fullmatch(value):
        allowed = (
            "字母、数字、点、下划线、连字符、冒号和括号"
            if pattern is _ALGORITHM_NAME_RE
            else "字母、数字、点、下划线和连字符"
        )
        raise BadRequestError(f"{label}仅允许{allowed}")
    return value


def validate_algorithm_name(name: str | None) -> str:
    """算法名由 PureCCL 生成/约束，这里仅做基本格式校验。"""
    if not isinstance(name, str) or not name:
        raise BadRequestError("算法名不能为空")
    if name in {".", ".."} or not _ALGORITHM_NAME_RE.fullmatch(name):
        raise BadRequestError("算法名仅允许字母、数字、点、下划线、连字符、冒号和括号")
    return name


def validate_flow_name(flow_name: str | None) -> str:
    return _validate_component(flow_name, "流文件名")


def validate_input_name(input_name: str | None) -> str:
    return _validate_component(input_name, "input 文件名")


def validate_pureccl_input(params: object) -> None:
    errors: list[str] = []

    def parse_uint(value: object, path: str) -> int | None:
        if isinstance(value, bool):
            errors.append(f"{path} 必须是非负整数")
            return None
        if isinstance(value, int):
            if value < 0:
                errors.append(f"{path} 必须是非负整数")
                return None
            return value
        if isinstance(value, str) and value.isdigit():
            return int(value)
        errors.append(f"{path} 必须是非负整数")
        return None

    def require_str(obj: dict, key: str, path: str) -> str | None:
        if key not in obj or not isinstance(obj[key], str):
            errors.append(f"{path}.{key} 必须是字符串")
            return None
        return obj[key]

    def require_list(obj: dict, key: str, path: str) -> list | None:
        if key not in obj or not isinstance(obj[key], list):
            errors.append(f"{path}.{key} 必须是数组")
            return None
        return obj[key]

    if not isinstance(params, dict):
        raise BadRequestError("params 必须是 JSON 对象")

    cluster = params.get("cluster")
    has_cluster = isinstance(cluster, dict)
    if not has_cluster:
        errors.append("缺少 cluster 对象")
        cluster = {}

    if has_cluster:
        require_str(cluster, "name", "cluster")
        for key in ("spd_num", "ocsd_num", "pod_num", "server_num"):
            if key in cluster:
                parse_uint(cluster[key], f"cluster.{key}")
            else:
                errors.append(f"缺少 cluster.{key}")

    server_list = require_list(cluster, "server_list", "cluster") if has_cluster else None
    topology_ranks: set[int] = set()
    if isinstance(server_list, list):
        if not server_list:
            errors.append("cluster.server_list 不能为空")
        for index, server in enumerate(server_list):
            path = f"cluster.server_list[{index}]"
            if not isinstance(server, dict):
                errors.append(f"{path} 必须是对象")
                continue
            for key in ("spd_id", "ocsd_id", "pod_id"):
                if key in server:
                    parse_uint(server[key], f"{path}.{key}")
                else:
                    errors.append(f"缺少 {path}.{key}")
            for key in ("serId", "rankIds"):
                values = require_list(server, key, path)
                if values is None:
                    continue
                if not values:
                    errors.append(f"{path}.{key} 不能为空")
                for item_index, item in enumerate(values):
                    rank = parse_uint(item, f"{path}.{key}[{item_index}]")
                    if rank is None:
                        continue
                    if key == "rankIds":
                        if rank in topology_ranks:
                            errors.append(f"cluster 中 rank {rank} 重复")
                        topology_ranks.add(rank)

    ops = require_list(params, "ops", "params")
    if isinstance(ops, list):
        if not ops:
            errors.append("ops 不能为空")
        for index, op in enumerate(ops):
            path = f"ops[{index}]"
            if not isinstance(op, dict):
                errors.append(f"{path} 必须是对象")
                continue
            op_name = require_str(op, "op", path)
            if op_name == "":
                errors.append(f"{path}.op 不能为空")
            if "data_size" in op:
                parse_uint(op["data_size"], f"{path}.data_size")
            else:
                errors.append(f"缺少 {path}.data_size")
            require_str(op, "data_type", path)
            require_str(op, "reduce_op", path)
            ranks = require_list(op, "rankIds", path)
            if isinstance(ranks, list):
                if not ranks:
                    errors.append(f"{path}.rankIds 不能为空")
                seen: set[int] = set()
                for rank_index, item in enumerate(ranks):
                    rank = parse_uint(item, f"{path}.rankIds[{rank_index}]")
                    if rank is None:
                        continue
                    if rank in seen:
                        errors.append(f"{path}.rankIds 中 rank {rank} 重复")
                    seen.add(rank)
                    if topology_ranks and rank not in topology_ranks:
                        errors.append(f"{path}.rankIds 中 rank {rank} 不在 cluster 中")

    if errors:
        raise BadRequestError(
            f"params 输入不合法：{errors[0]}",
            {"errors": errors},
        )
