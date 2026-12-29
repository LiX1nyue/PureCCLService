"""流文件查询服务。"""

from __future__ import annotations

from pathlib import Path

from ..repositories import flow_repo
from ..utils.exceptions import AppError, NotFoundError
from ..utils.validators import validate_flow_name


def list_flows() -> list[dict]:
    """接口 3：返回已生成的流文件记录。"""
    return flow_repo.list_flows()


def get_flow_content(flow_name: str) -> str:
    """接口 4：返回流文件文本内容。

    一次 PureCCL 运行可能产生多个 op CSV；单文件时原样返回，
    多文件时按文件名顺序拼接并标注每个 op 文件名。
    """
    flow_name = validate_flow_name(flow_name)
    record = flow_repo.get_flow(flow_name)
    if record is None:
        raise NotFoundError("流文件不存在")

    directory = Path(record["directory"])
    if not directory.is_dir():
        raise AppError("流文件目录不存在")

    csv_files = sorted(directory.glob("op_*.csv")) or sorted(directory.glob("*.csv"))
    if not csv_files:
        raise AppError("流文件不存在")

    try:
        contents = [
            (path.name, path.read_text(encoding="utf-8")) for path in csv_files
        ]
    except UnicodeDecodeError as exc:
        raise AppError("流文件编码异常") from exc

    if len(contents) == 1:
        return contents[0][1]

    sections = [
        f"# ==== {filename} ====\n{content}"
        for filename, content in contents
    ]
    return "\n\n".join(sections)
