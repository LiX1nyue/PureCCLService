"""应用配置。"""

from __future__ import annotations

import os
from pathlib import Path

_BACKEND_DIR = Path(__file__).resolve().parents[1]
_REPO_ROOT = _BACKEND_DIR.parent


def _env_path(name: str, default: Path) -> str:
    value = os.environ.get(name)
    return str(Path(value).resolve() if value else default.resolve())


_DATA_DIR = _env_path("PURECCL_DATA_DIR", _BACKEND_DIR / "data")


class Config:
    DATA_DIR = _DATA_DIR
    DB_PATH = _env_path("PURECCL_DB_PATH", Path(_DATA_DIR) / "app.db")

    ALGO_MANAGER_PATH = _env_path(
        "PURECCL_ALGO_MANAGER",
        _REPO_ROOT / "third_party" / "pureccl" / ".pureccl" / "bin" / "algo_manager",
    )
    PURECCL_WORKSPACE = _env_path(
        "PURECCL_WORKSPACE",
        Path(_DATA_DIR) / "algorithms" / "pureccl",
    )
    PURECCL_COMPILE_COMMON = _env_path(
        "PURECCL_COMPILE_COMMON",
        _REPO_ROOT / "third_party" / "pureccl" / "src" / "compile_common",
    )
    FLOWCHECKER_PATH = _env_path(
        "PURECCL_FLOWCHECKER_PATH",
        _REPO_ROOT / "third_party" / "cclflowschecker" / "build" / "cclflows-check",
    )

    PURECCL_UPLOAD_TIMEOUT = int(os.environ.get("PURECCL_UPLOAD_TIMEOUT", "300"))
    PURECCL_RUN_TIMEOUT = int(os.environ.get("PURECCL_RUN_TIMEOUT", "1800"))
    PURECCL_RUN_MEMORY = os.environ.get("PURECCL_RUN_MEMORY", "2g")
    PURECCL_RUN_CPUS = os.environ.get("PURECCL_RUN_CPUS", "1")
    FLOWCHECKER_TIMEOUT = int(os.environ.get("FLOWCHECKER_TIMEOUT", "100"))
    MAX_CONTENT_LENGTH = int(
        os.environ.get("MAX_CONTENT_LENGTH", str(20 * 1024 * 1024))
    )
