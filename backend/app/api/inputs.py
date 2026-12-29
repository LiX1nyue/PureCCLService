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
    """上传或更新 input.json 文件。"""
    input_name = request.form.get("name")
    input_file = request.files.get("file")
    if input_file is None:
        raise BadRequest("缺少 file")
    return ok(upload_input(input_name, input_file))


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
