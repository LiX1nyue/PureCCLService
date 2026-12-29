"""算法运行服务：调用 PureCCL algo_manager run 并保存多 op 结果目录。"""

from __future__ import annotations

import json
import os
import shutil
import tempfile
import uuid
from datetime import datetime
from pathlib import Path

from flask import current_app

from ..repositories import algorithm_repo, flow_repo
from ..utils.exceptions import (
    AppError,
    BadRequestError,
    ConflictError,
    NotFoundError,
    UnprocessableError,
)
from ..utils.process import run_command
from ..utils.storage import safe_join
from ..utils.validators import (
    validate_algorithm_name,
    validate_flow_name,
    validate_version,
)


def _get_data_dir() -> Path:
    data_dir = Path(current_app.config["DATA_DIR"])
    data_dir.mkdir(parents=True, exist_ok=True)
    return data_dir.resolve()


def _get_tmp_root() -> Path:
    root = _get_data_dir() / "tmp"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _get_flows_root() -> Path:
    root = _get_data_dir() / "flows"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _flow_size(directory: Path) -> int:
    csv_files = list(directory.glob("*.csv"))
    if not csv_files:
        return sum(
            path.stat().st_size for path in directory.iterdir() if path.is_file()
        )
    return sum(path.stat().st_size for path in csv_files if path.is_file())


def _read_run_log(output_dir: Path) -> str:
    log_path = output_dir / "run.log"
    if not log_path.is_file():
        return ""
    try:
        return log_path.read_text(encoding="utf-8", errors="replace").rstrip()
    except OSError:
        return ""


def _make_flow_name(name: str, version: str) -> str:
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    suffix = uuid.uuid4().hex[:8]
    return f"{name}_{version}_{stamp}_{suffix}.flow"


def _publish_flow(
    *,
    output_dir: Path,
    input_path: Path,
    params_json: str,
    name: str,
    version: str,
    output_name: str | None,
) -> tuple[str, str, int]:
    flows_root = _get_flows_root()
    shutil.copy2(input_path, output_dir / "input.json")
    size = _flow_size(output_dir)

    while True:
        flow_name = output_name or _make_flow_name(name, version)
        final_dir = safe_join(flows_root, flow_name)
        if flow_repo.get_flow(flow_name) is not None or final_dir.exists():
            if output_name is not None:
                raise ConflictError("流文件名已存在")
            continue

        created_at = datetime.now().isoformat(timespec="seconds")
        if not flow_repo.create_flow(
            name=flow_name,
            algorithm=name,
            version=version,
            params_json=params_json,
            directory=str(final_dir),
            created_at=created_at,
            size=size,
        ):
            if output_name is not None:
                raise ConflictError("流文件名已存在")
            continue

        try:
            os.rename(output_dir, final_dir)
        except OSError as exc:
            flow_repo.delete_flow(flow_name)
            if output_name is not None and (
                final_dir.exists() or flow_repo.get_flow(flow_name) is not None
            ):
                raise ConflictError("流文件名已存在") from exc
            raise AppError(
                "保存流文件失败",
                {"error": str(exc)},
            ) from exc

        return flow_name, created_at, size


def run_algorithm(
    *,
    name: str,
    version: str,
    params: dict,
    output_name: str | None,
) -> dict:
    """接口 2：通过 algo_manager 运行算法，并发布本次运行的多 op 输出目录。"""
    name = validate_algorithm_name(name)
    version = validate_version(version)
    if output_name is not None:
        output_name = validate_flow_name(output_name)

    record = algorithm_repo.get_algorithm(name, version)
    if record is None:
        raise NotFoundError("算法或版本不存在")

    if output_name is not None:
        final_dir = safe_join(_get_flows_root(), output_name)
        if flow_repo.get_flow(output_name) is not None or final_dir.exists():
            raise ConflictError("流文件名已存在")

    manager = Path(current_app.config["ALGO_MANAGER_PATH"])
    if not manager.is_file():
        raise AppError(
            "未找到 algo_manager，请先构建 PureCCL",
            {"path": str(manager)},
        )

    workspace = Path(record["workspace"]).resolve()
    if not workspace.is_dir():
        raise AppError("PureCCL 工作区不存在", {"workspace": str(workspace)})

    try:
        params_json = json.dumps(params, ensure_ascii=False, allow_nan=False)
    except (TypeError, ValueError) as exc:
        raise BadRequestError("params 无法序列化为 JSON") from exc

    timeout = float(current_app.config.get("PURECCL_RUN_TIMEOUT", 300))
    with tempfile.TemporaryDirectory(dir=str(_get_tmp_root())) as tmp_dir_str:
        tmp_dir = Path(tmp_dir_str)
        input_path = tmp_dir / "input.json"
        input_path.write_text(params_json, encoding="utf-8")
        output_dir = tmp_dir / "output"

        command = [
            str(manager),
            "run",
            "-i",
            str(input_path),
            "-o",
            str(output_dir),
            "-n",
            record["pureccl_algorithm"],
            "-v",
            record["pureccl_version"],
            "-w",
            str(workspace),
        ]
        try:
            result = run_command(command, timeout=timeout)
        except OSError as exc:
            raise AppError(
                "无法执行 algo_manager",
                {"error": str(exc)},
            ) from exc

        if result.timed_out or result.returncode != 0:
            parts = []
            run_log = _read_run_log(output_dir)
            if run_log:
                parts.append(run_log)
            if result.stderr.strip():
                parts.append(result.stderr.rstrip())
            if result.timed_out:
                parts.append(f"运行超时（超过 {int(timeout)} 秒）")
            log = "\n".join(parts) or "算法运行失败"
            raise UnprocessableError("算法运行失败", {"log": log})

        if not output_dir.is_dir():
            raise AppError("algo_manager 运行成功但未生成输出目录")

        flow_name, created_at, _ = _publish_flow(
            output_dir=output_dir,
            input_path=input_path,
            params_json=params_json,
            name=name,
            version=version,
            output_name=output_name,
        )

    return {
        "flow_file": flow_name,
        "algorithm": name,
        "version": version,
        "created_at": created_at,
    }
