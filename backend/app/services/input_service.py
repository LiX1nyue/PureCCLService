"""input.json 文件管理服务。"""

from __future__ import annotations

import json
import os
import tempfile
from datetime import datetime
from pathlib import Path

from flask import current_app
from werkzeug.datastructures import FileStorage

from ..repositories import input_repo
from ..utils.exceptions import AppError, BadRequestError, NotFoundError
from ..utils.storage import safe_join
from ..utils.validators import validate_input_name


def _get_data_dir() -> Path:
    root = Path(current_app.config["DATA_DIR"])
    root.mkdir(parents=True, exist_ok=True)
    return root.resolve()


def _get_tmp_root() -> Path:
    root = _get_data_dir() / "tmp"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _get_inputs_root() -> Path:
    root = _get_data_dir() / "inputs"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _resolve_input_path(input_name: str) -> tuple[dict, Path]:
    input_name = validate_input_name(input_name)
    record = input_repo.get_input(input_name)
    if record is None:
        raise NotFoundError("input.json 文件不存在")

    root = _get_inputs_root().resolve()
    path = Path(record["path"]).resolve()
    if not path.is_relative_to(root):
        raise AppError("input.json 路径不合法")
    if not path.is_file():
        raise AppError("input.json 文件不存在")
    return record, path


def upload_input(
    input_name: str | None,
    file: FileStorage | None = None,
    content: str | None = None,
) -> dict:
    if file is None and content is None:
        raise BadRequestError("缺少 file 或 content")
    if file is not None and content is not None:
        raise BadRequestError("file 与 content 只能提供一种")

    filename = (file.filename or "") if file is not None else ""
    if file is not None and not filename.lower().endswith(".json"):
        raise BadRequestError("仅支持上传 .json 文件")

    candidate = (input_name or "").strip()
    if not candidate:
        if file is None:
            raise BadRequestError("粘贴内容时必须填写 input 名称")
        derived = Path(filename).name
        candidate = derived[:-5] if derived.lower().endswith(".json") else derived
    input_name = validate_input_name(candidate)

    with tempfile.TemporaryDirectory(dir=str(_get_tmp_root())) as tmp_dir_str:
        tmp_path = Path(tmp_dir_str) / "source.json"
        if file is not None:
            file.save(str(tmp_path))
        else:
            assert content is not None
            tmp_path.write_bytes(content.encode("utf-8"))
        if not tmp_path.is_file() or tmp_path.stat().st_size == 0:
            raise BadRequestError("上传的 input.json 文件为空")

        raw_bytes = tmp_path.read_bytes()
        try:
            text = raw_bytes.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise BadRequestError("input.json 必须是 UTF-8 文本") from exc
        try:
            parsed = json.loads(text)
        except json.JSONDecodeError as exc:
            raise BadRequestError(
                "input.json 不是合法的 JSON",
                {"error": str(exc)},
            ) from exc
        if not isinstance(parsed, dict):
            raise BadRequestError("input.json 顶层必须是 JSON 对象")

        inputs_root = _get_inputs_root()
        final_path = safe_join(inputs_root, f"{input_name}.json")
        existing = input_repo.get_input(input_name)
        os.replace(tmp_path, final_path)

    updated_at = datetime.now().isoformat(timespec="seconds")
    created_at = existing["created_at"] if existing else updated_at
    input_repo.upsert_input(
        name=input_name,
        path=str(final_path),
        size=len(raw_bytes),
        created_at=created_at,
        updated_at=updated_at,
    )

    return {
        "name": input_name,
        "size": len(raw_bytes),
        "created_at": created_at,
        "updated_at": updated_at,
    }


def list_inputs() -> list[dict]:
    return input_repo.list_inputs()


def get_input_content(input_name: str) -> str:
    _, path = _resolve_input_path(input_name)
    try:
        return path.read_text(encoding="utf-8")
    except UnicodeDecodeError as exc:
        raise AppError("input.json 编码异常") from exc


def get_input_bytes(input_name: str) -> bytes:
    _, path = _resolve_input_path(input_name)
    return path.read_bytes()


def read_input_for_run(input_name: str) -> tuple[str, str]:
    input_name = validate_input_name(input_name)
    _, path = _resolve_input_path(input_name)
    try:
        text = path.read_text(encoding="utf-8")
    except UnicodeDecodeError as exc:
        raise AppError("input.json 编码异常") from exc
    try:
        parsed = json.loads(text)
    except json.JSONDecodeError as exc:
        raise BadRequestError("input.json 不是合法的 JSON") from exc
    if not isinstance(parsed, dict):
        raise BadRequestError("input.json 顶层必须是 JSON 对象")
    return input_name, text
