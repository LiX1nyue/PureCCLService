"""文件路径管理与运行时目录初始化。"""

from __future__ import annotations

from pathlib import Path

from flask import current_app

from .exceptions import BadRequestError


def ensure_runtime_dirs(app=None) -> None:
    config = app.config if app is not None else current_app.config
    data_dir = Path(config["DATA_DIR"])
    for name in ("algorithms", "inputs", "flows", "tmp"):
        (data_dir / name).mkdir(parents=True, exist_ok=True)
    Path(config["PURECCL_WORKSPACE"]).mkdir(parents=True, exist_ok=True)
    Path(config["DB_PATH"]).parent.mkdir(parents=True, exist_ok=True)


def safe_join(root: Path, *parts: str) -> Path:
    root_resolved = root.resolve()
    target = root_resolved.joinpath(*parts).resolve()
    if not target.is_relative_to(root_resolved):
        raise BadRequestError("路径不合法")
    return target
