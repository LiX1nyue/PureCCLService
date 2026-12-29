"""流文件相关接口。"""

from flask import Blueprint, Response

from ..services.check_service import check_flow
from ..services.flow_service import get_flow_content, get_flow_download, list_flows
from ..utils.response import ok

bp = Blueprint("flows", __name__, url_prefix="/api/flows")


@bp.get("")
def list_flows_view():
    """接口 3：查询所有已生成的流文件。"""
    return ok(list_flows())


@bp.get("/<flow_name>")
def get_flow_view(flow_name: str):
    """接口 4：按名称获取流文件内容。"""
    content = get_flow_content(flow_name)
    return Response(content, content_type="text/plain; charset=utf-8")


@bp.get("/<flow_name>/check")
def check_flow_view(flow_name: str):
    """接口 7：调用 CCLFlowsChecker 检查指定流文件。"""
    return ok(check_flow(flow_name))


@bp.get("/<flow_name>/download")
def download_flow_view(flow_name: str):
    """下载流 CSV：单 op 返回 CSV，多 op 返回 zip。"""
    filename, data, content_type = get_flow_download(flow_name)
    return Response(
        data,
        content_type=content_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
