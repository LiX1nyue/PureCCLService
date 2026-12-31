"""input.json 文件管理接口。"""

from flask import Blueprint, Response, request
from werkzeug.exceptions import BadRequest

from ..services.input_service import (
    get_input_bytes,
    get_input_content,
    list_inputs,
    upload_input,
)
from ..utils.response import ok

bp = Blueprint("inputs", __name__, url_prefix="/api/inputs")


@bp.post("")
def upload_input_view():
    """上传或更新 input.json 文件，支持 multipart 文件或表单粘贴内容。"""
    input_name = request.form.get("name")
    input_file = request.files.get("file")
    input_content = request.form.get("content")

    if input_file is None and input_content is None:
        raise BadRequest("缺少 file 或 content")
    if input_file is not None and input_content is not None:
        raise BadRequest("file 与 content 只能提供一种")
    if input_file is None and not (input_content or "").strip():
        raise BadRequest("粘贴的 input.json 内容为空")

    return ok(upload_input(input_name, file=input_file, content=input_content))


@bp.get("")
def list_inputs_view():
    """查询所有已上传的 input.json 文件。"""
    return ok(list_inputs())


@bp.get("/<input_name>")
def get_input_view(input_name: str):
    """查看 input.json 文件内容。"""
    content = get_input_content(input_name)
    return Response(content, content_type="text/plain; charset=utf-8")


@bp.get("/<input_name>/download")
def download_input_view(input_name: str):
    """下载 input.json 文件。"""
    data = get_input_bytes(input_name)
    return Response(
        data,
        content_type="application/json; charset=utf-8",
        headers={
            "Content-Disposition": f'attachment; filename="{input_name}.json"',
        },
    )
