"""算法管理服务：通过 PureCCL algo_manager 上传、查询和读取源码。"""

from __future__ import annotations

import tempfile
from datetime import datetime
from pathlib import Path

from flask import current_app
from werkzeug.datastructures import FileStorage

from ..repositories import algorithm_repo
from ..utils.exceptions import AppError, BadRequestError, NotFoundError
from ..utils.validators import validate_algorithm_name, validate_version
from .compile_service import upload_to_pureccl


def _get_data_dir() -> Path:
    data_dir = Path(current_app.config["DATA_DIR"])
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir.resolve()


def _get_tmp_root() -> Path:
    root = _get_data_dir() / "tmp"
    root.mkdir(parents=True, exist_ok=True)
    return root


def upload_algorithm(
    name: str,
    version: str,
    source_file: FileStorage | None = None,
    source_code: str | None = None,
) -> dict:
    """接口 1：调用 algo_manager 编译入库，并保存后端逻辑版本映射。

    支持上传 `.cpp` 文件，或直接提交完整源码文本（二选一）。
    """
    name = validate_algorithm_name(name)
    version = validate_version(version)

    if source_file is None and source_code is None:
        raise BadRequestError("缺少算法源码")
    if source_file is not None and source_code is not None:
        raise BadRequestError("file 与 source 只能提供一种")

    if source_file is not None:
        filename = source_file.filename or ""
        if not filename.lower().endswith(".cpp"):
            raise BadRequestError("仅支持上传 .cpp 源文件")

    with tempfile.TemporaryDirectory(dir=str(_get_tmp_root())) as tmp_dir_str:
        tmp_source = Path(tmp_dir_str) / "source.cpp"
        if source_file is not None:
            source_file.save(str(tmp_source))
            if not tmp_source.is_file() or tmp_source.stat().st_size == 0:
                raise BadRequestError("上传的源码文件为空")
        else:
            assert source_code is not None
            if not source_code.strip():
                raise BadRequestError("粘贴的源码内容为空")
            try:
                data = source_code.encode("utf-8")
            except UnicodeEncodeError as exc:
                raise BadRequestError("源码必须是 UTF-8 文本") from exc
            tmp_source.write_bytes(data)

        uploaded = upload_to_pureccl(name, tmp_source)

    updated_at = datetime.now().isoformat(timespec="seconds")
    algorithm_repo.upsert_algorithm(
        name=name,
        version=version,
        pureccl_algorithm=uploaded["algorithm"],
        pureccl_version=uploaded["version"],
        uid=uploaded["uid"],
        workspace=uploaded["workspace"],
        source_path=uploaded["source_path"],
        compiled_path=uploaded["binary_path"],
        updated_at=updated_at,
    )

    return {
        "name": name,
        "version": version,
        "updated_at": updated_at,
    }


def list_algorithms() -> list[dict]:
    """接口 5：返回所有逻辑算法及其可用版本。"""
    rows = algorithm_repo.list_algorithms()
    grouped: dict[str, dict] = {}

    for row in rows:
        name = row["name"]
        updated_at = row["updated_at"]
        item = grouped.get(name)
        if item is None:
            item = {
                "name": name,
                "versions": [],
                "updated_at": updated_at,
            }
            grouped[name] = item
        item["versions"].append(row["version"])
        if updated_at > item["updated_at"]:
            item["updated_at"] = updated_at

    return sorted(grouped.values(), key=lambda item: item["name"])


def _resolve_algorithm_source(name: str, version: str) -> tuple[str, str, Path]:
    name = validate_algorithm_name(name)
    version = validate_version(version)

    record = algorithm_repo.get_algorithm(name, version)
    if record is None:
        raise NotFoundError("算法或版本不存在")

    workspace = Path(record["workspace"]).resolve()
    source_path = Path(record["source_path"]).resolve()
    if not source_path.is_relative_to(workspace):
        raise AppError("算法源码路径不合法")
    if not source_path.is_file():
        raise AppError("算法源码文件不存在")
    return name, version, source_path


def get_algorithm_source(name: str, version: str) -> str:
    """接口 6：按逻辑算法名和版本读取 PureCCL revision 中的完整源码。"""
    _, _, source_path = _resolve_algorithm_source(name, version)
    try:
        return source_path.read_text(encoding="utf-8")
    except UnicodeDecodeError as exc:
        raise AppError("算法源码文件编码异常") from exc


def download_algorithm_source(name: str, version: str) -> tuple[str, bytes]:
    name, version, source_path = _resolve_algorithm_source(name, version)
    return f"{name}_{version}.cpp", source_path.read_bytes()
