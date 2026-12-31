"""流文件检查服务：调用 CCLFlowsChecker 校验每个 op 的 CSV。"""

from __future__ import annotations

import tempfile
from pathlib import Path

from flask import current_app

from ..repositories import flow_repo
from ..utils.exceptions import AppError, NotFoundError
from ..utils.process import CommandResult, run_command
from ..utils.validators import validate_flow_name


def _get_tmp_root() -> Path:
    data_dir = Path(current_app.config["DATA_DIR"])
    root = data_dir / "tmp"
    root.mkdir(parents=True, exist_ok=True)
    return root


def _resolve_checker() -> Path:
    checker = Path(current_app.config["FLOWCHECKER_PATH"])
    if not checker.is_file():
        raise AppError(
            "未找到 cclflows-check，请先编译 CCLFlowsChecker",
            {"path": str(checker)},
        )
    return checker


def _parse_checker_result(result: CommandResult) -> tuple[bool, str]:
    output = result.output.strip()
    if result.timed_out:
        raise AppError(
            "流文件检查超时",
            {"log": output or "检查超时"},
        )

    lines = [line.strip() for line in output.splitlines() if line.strip()]
    status = lines[0] if lines else ""
    if status == "PASS":
        if result.returncode != 0:
            raise AppError(
                "cclflows-check 返回状态异常",
                {"returncode": result.returncode, "log": output},
            )
        return True, output
    if status == "FAIL":
        return False, output
    raise AppError(
        "cclflows-check 执行异常",
        {"returncode": result.returncode, "log": output},
    )


def check_flow(
    flow_name: str,
    *,
    no_mem_conflict: bool = False,
    enable_buffer: bool = False,
) -> dict:
    """接口 7：检查指定流文件，不修改原文件内容。

    `no_mem_conflict=True` 时给 checker 追加 `--no-check-mem-conflict` 参数；
    `enable_buffer=True` 时追加 `--enable-buffer`，不指定缓冲区大小（默认等于
    各 op 的 data_size）。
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

    checker = _resolve_checker()
    timeout = float(current_app.config.get("FLOWCHECKER_TIMEOUT", 100))

    with tempfile.TemporaryDirectory(dir=str(_get_tmp_root())) as tmp_dir_str:
        input_path = directory / "input.json"
        if not input_path.is_file():
            input_path = Path(tmp_dir_str) / "input.json"
            try:
                input_path.write_text(
                    record["params_json"] or "{}",
                    encoding="utf-8",
                )
            except (OSError, TypeError) as exc:
                raise AppError("无法准备检查输入文件", {"error": str(exc)}) from exc

        results: list[tuple[str, bool, str]] = []
        for csv_path in csv_files:
            command = [
                str(checker),
                "--input",
                str(input_path),
                "--flows",
                csv_path.name,
            ]
            if no_mem_conflict:
                command.append("--no-check-mem-conflict")
            if enable_buffer:
                command.append("--enable-buffer")
            try:
                result = run_command(command, timeout=timeout, cwd=directory)
            except OSError as exc:
                raise AppError(
                    "无法执行 cclflows-check",
                    {"error": str(exc)},
                ) from exc
            passed, output = _parse_checker_result(result)
            results.append((csv_path.name, passed, output))

    passed = all(item[1] for item in results)
    if len(results) == 1:
        check_info = results[0][2]
    else:
        check_info = "\n\n".join(
            f"[{filename}]\n{output}"
            for filename, _, output in results
        )

    return {
        "flow_file": flow_name,
        "passed": passed,
        "check_info": check_info,
    }
