"""流文件查询与下载服务。"""

from __future__ import annotations

import io
import zipfile
from pathlib import Path

from ..repositories import flow_repo
from ..utils.exceptions import AppError, NotFoundError
from ..utils.validators import validate_flow_name


def list_flows() -> list[dict]:
    """接口 3：返回已生成的流文件记录。"""
    return flow_repo.list_flows()


def _get_flow_directory(flow_name: str) -> tuple[dict, Path, list[Path]]:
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
    return record, directory, csv_files


def get_flow_content(flow_name: str) -> str:
    """接口 4：返回流文件文本内容。

    一次 PureCCL 运行可能产生多个 op CSV；单文件时原样返回，
    多文件时按文件名顺序拼接并标注每个 op 文件名。
    """
    flow_name = validate_flow_name(flow_name)
    _, _, csv_files = _get_flow_directory(flow_name)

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


def get_flow_download(flow_name: str) -> tuple[str, bytes, str]:
    """下载流 CSV：单 op 返回 CSV，多 op 打包为 zip。"""
    flow_name = validate_flow_name(flow_name)
    _, _, csv_files = _get_flow_directory(flow_name)

    if len(csv_files) == 1:
        return (
            f"{flow_name}.csv",
            csv_files[0].read_bytes(),
            "text/csv; charset=utf-8",
        )

    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_DEFLATED) as archive:
        for csv_path in csv_files:
            archive.write(csv_path, arcname=csv_path.name)
    return f"{flow_name}.zip", buffer.getvalue(), "application/zip"
