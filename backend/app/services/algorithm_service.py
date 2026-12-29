"""算法管理服务：上传/更新算法、查询算法列表、读取源码。"""

from __future__ import annotations

import os
import tempfile
import threading
from datetime import datetime
from pathlib import Path

from flask import current_app
from werkzeug.datastructures import FileStorage

from ..repositories import algorithm_repo
from ..utils.exceptions import AppError, BadRequestError, NotFoundError
from ..utils.validators import validate_algorithm_name, validate_version
from .compile_service import compile_cpp

_locks_guard = threading.Lock()
_version_locks: dict[tuple[str, str], threading.Lock] = {}


def _get_version_lock(name: str, version: str) -> threading.Lock:
    key = (name, version)
    with _locks_guard:
        lock = _version_locks.get(key)
        if lock is None:
            lock = threading.Lock()
            _version_locks[key] = lock
        return lock


def _get_data_dir() -> Path:
    data_dir = Path(current_app.config["DATA_DIR"])
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir.resolve()


def _get_algorithms_root() -> Path:
    root = _get_data_dir() / "algorithms"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _get_tmp_root() -> Path:
    root = _get_data_dir() / "tmp"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _get_algorithm_dir(name: str, version: str) -> Path:
    root = _get_algorithms_root()
    target = (root / name / version).resolve()
    if not target.is_relative_to(root):
        raise BadRequestError("算法路径不合法")
    return target


def upload_algorithm(
    name: str,
    version: str,
    source_file: FileStorage,
) -> dict:
    """接口 1：编译并保存算法，同一算法名和版本会被覆盖更新。"""
    name = validate_algorithm_name(name)
    version = validate_version(version)

    filename = source_file.filename or ""
    if not filename.lower().endswith(".cpp"):
        raise BadRequestError("仅支持上传 .cpp 源文件")

    with _get_version_lock(name, version):
        with tempfile.TemporaryDirectory(dir=str(_get_tmp_root())) as tmp_dir_str:
            tmp_dir = Path(tmp_dir_str)
            tmp_source = tmp_dir / "source.cpp"
            tmp_compiled = tmp_dir / "compiled"

            source_file.save(str(tmp_source))
            if not tmp_source.is_file() or tmp_source.stat().st_size == 0:
                raise BadRequestError("上传的源码文件为空")

            compile_cpp(tmp_source, tmp_compiled)

            if not tmp_compiled.is_file():
                raise AppError("编译成功但未生成编译产物")

            final_dir = _get_algorithm_dir(name, version)
            final_dir.mkdir(parents=True, exist_ok=True)
            final_source = final_dir / "source.cpp"
            final_compiled = final_dir / "compiled"

            os.replace(tmp_source, final_source)
            os.replace(tmp_compiled, final_compiled)

        updated_at = datetime.now().isoformat(timespec="seconds")
        algorithm_repo.upsert_algorithm(
            name=name,
            version=version,
            source_path=str(final_source),
            compiled_path=str(final_compiled),
            updated_at=updated_at,
        )

    return {
        "name": name,
        "version": version,
        "updated_at": updated_at,
    }


def list_algorithms() -> list[dict]:
    """接口 5：返回所有算法及其可用版本。"""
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


def get_algorithm_source(name: str, version: str) -> str:
    """接口 6：按算法名和版本读取完整源码。"""
    name = validate_algorithm_name(name)
    version = validate_version(version)

    record = algorithm_repo.get_algorithm(name, version)
    if record is None:
        raise NotFoundError("算法或版本不存在")

    source_path = Path(record["source_path"])
    if not source_path.is_file():
        raise AppError("算法源码文件不存在")

    try:
        return source_path.read_text(encoding="utf-8")
    except UnicodeDecodeError as exc:
        raise AppError("算法源码文件编码异常") from exc
