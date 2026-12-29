"""调用 PureCCL algo_manager 完成算法编译入库。"""

from __future__ import annotations

import re
from pathlib import Path

from flask import current_app

from ..utils.exceptions import AppError, UnprocessableError
from ..utils.process import run_command

_UPLOAD_SUCCESS_RE = re.compile(
    r"^upload success:\s*"
    r"algorithm=(?P<algorithm>\S+)\s+"
    r"version=(?P<version>\S+)\s+"
    r"uid=(?P<uid>\S+)\s+"
    r"source=(?P<source>.+?)\s*$",
    re.MULTILINE,
)


def upload_to_pureccl(name: str, source_file: Path) -> dict:
    """调用 algo_manager upload，返回纯入库结果。

    每次上传使用独立的临时源码和 algo_manager 自身的 staging/revision，
    不在 Python 层加锁。
    """
    manager = Path(current_app.config["ALGO_MANAGER_PATH"])
    if not manager.is_file():
        raise AppError(
            "未找到 algo_manager，请先构建 PureCCL",
            {"path": str(manager)},
        )

    compile_common = Path(current_app.config["PURECCL_COMPILE_COMMON"])
    if not compile_common.is_dir():
        raise AppError(
            "未找到 PureCCL compile_common 目录",
            {"path": str(compile_common)},
        )

    workspace = Path(current_app.config["PURECCL_WORKSPACE"]).resolve()
    workspace.mkdir(parents=True, exist_ok=True)

    timeout = float(current_app.config.get("PURECCL_UPLOAD_TIMEOUT", 300))
    command = [
        str(manager),
        "upload",
        "-f",
        str(source_file),
        "-n",
        name,
        "-w",
        str(workspace),
        "-p",
        str(compile_common),
        "-u",
    ]
    try:
        result = run_command(command, timeout=timeout)
    except OSError as exc:
        raise AppError(
            "无法执行 algo_manager",
            {"error": str(exc)},
        ) from exc

    if result.timed_out:
        log = result.output
        message = f"编译超时（超过 {int(timeout)} 秒）"
        compile_log = f"{log}\n{message}" if log else message
        raise UnprocessableError("编译超时", {"compile_log": compile_log})

    if result.returncode != 0:
        raise UnprocessableError(
            "编译失败",
            {"compile_log": result.output or "编译失败"},
        )

    match = _UPLOAD_SUCCESS_RE.search(result.stdout)
    if match is None:
        raise AppError(
            "无法解析 algo_manager 上传输出",
            {"output": result.output},
        )

    algorithm = match.group("algorithm")
    pureccl_version = match.group("version")
    uid = match.group("uid")
    if Path(uid).name != uid or uid in {"", ".", ".."}:
        raise AppError("algo_manager 返回了非法 UID", {"uid": uid})

    source_path = Path(match.group("source")).resolve()
    if not source_path.is_relative_to(workspace):
        raise AppError(
            "algo_manager 返回的源码路径不在工作区内",
            {"source_path": str(source_path), "workspace": str(workspace)},
        )
    if not source_path.is_file():
        raise AppError("algo_manager 产物缺少源码文件", {"source_path": str(source_path)})

    binary_path = (
        workspace
        / ".pureccl"
        / "bin"
        / "algorithms"
        / "revisions"
        / uid
        / "runner"
    ).resolve()
    if not binary_path.is_relative_to(workspace):
        raise AppError("algo_manager 返回的产物路径不合法", {"uid": uid})
    if not binary_path.is_file():
        raise AppError("algo_manager 产物缺少 runner", {"binary_path": str(binary_path)})

    return {
        "algorithm": algorithm,
        "version": pureccl_version,
        "uid": uid,
        "workspace": str(workspace),
        "source_path": str(source_path),
        "binary_path": str(binary_path),
    }
