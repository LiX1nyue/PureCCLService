"""算法相关接口：上传、运行、查询和获取源码。"""

from flask import Blueprint, Response, request
from werkzeug.exceptions import BadRequest

from ..services.algorithm_service import (
    download_algorithm_source,
    get_algorithm_source,
    list_algorithms,
    upload_algorithm,
)
from ..services.run_service import run_algorithm
from ..utils.response import ok

bp = Blueprint("algorithms", __name__, url_prefix="/api/algorithms")


def _request_json_object() -> dict:
    """返回 JSON 对象；允许运行请求完全不带请求体。"""
    payload = request.get_json(silent=True)
    if payload is None:
        if request.data:
            raise BadRequest("请求体必须是合法 JSON")
        return {}
    if not isinstance(payload, dict):
        raise BadRequest("请求体必须是 JSON 对象")
    return payload


@bp.post("")
def upload_algorithm_view():
    """接口 1：上传或更新 C++ 算法，支持 multipart 文件或表单源码文本。"""
    name = request.form.get("name")
    version = request.form.get("version")
    source_file = request.files.get("file")
    source_code = request.form.get("source")

    if not name or not version or (source_file is None and source_code is None):
        raise BadRequest("缺少 name、version 或 file/source")

    if source_file is None and not source_code.strip():
        raise BadRequest("粘贴的源码内容为空")

    return ok(
        upload_algorithm(
            name,
            version,
            source_file=source_file,
            source_code=source_code,
        )
    )


@bp.post("/<name>/versions/<version>/run")
def run_algorithm_view(name: str, version: str):
    """接口 2：运行指定算法并生成流文件。"""
    payload = _request_json_object()

    input_name = payload.get("input_name")
    if input_name is not None and not isinstance(input_name, str):
        raise BadRequest("input_name 必须是字符串")

    if input_name is not None:
        if "params" in payload:
            raise BadRequest("input_name 与 params 不能同时提供")
        params = None
    else:
        params = payload.get("params", {})
        if not isinstance(params, dict):
            raise BadRequest("params 必须是 JSON 对象")

    output_name = payload.get("output_name")
    if output_name is not None and not isinstance(output_name, str):
        raise BadRequest("output_name 必须是字符串")

    enable_buffer = payload.get("enable_buffer", False)
    if not isinstance(enable_buffer, bool):
        raise BadRequest("enable_buffer 必须是布尔值")

    result = run_algorithm(
        name=name,
        version=version,
        params=params,
        input_name=input_name,
        output_name=output_name,
        enable_buffer=enable_buffer,
    )
    return ok(result)


@bp.get("")
def list_algorithms_view():
    """接口 5：查询所有已上传的算法及版本。"""
    return ok(list_algorithms())


@bp.get("/<name>/versions/<version>/source")
def get_algorithm_source_view(name: str, version: str):
    """接口 6：按算法名和版本获取完整源代码。"""
    source = get_algorithm_source(name, version)
    return Response(source, content_type="text/plain; charset=utf-8")


@bp.get("/<name>/versions/<version>/source/download")
def download_algorithm_source_view(name: str, version: str):
    """下载指定算法版本的源码文件。"""
    filename, data = download_algorithm_source(name, version)
    return Response(
        data,
        content_type="text/plain; charset=utf-8",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
