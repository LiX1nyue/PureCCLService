"""流文件相关接口。"""

from flask import Blueprint, Response, request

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
    """接口 7：调用 CCLFlowsChecker 检查指定流文件。

    可选查询参数 `no_mem_conflict=1` 会跳过 checker 的并发内存冲突检查，
    用于大流文件快速校验（其余检查阶段保持不变）；`enable_buffer=1` 会开启
    checker 的逻辑缓冲区模式（缓冲区大小默认等于各 op 的 data_size）。
    """
    no_mem_conflict = request.args.get("no_mem_conflict", "").strip().lower() in {
        "1",
        "true",
        "yes",
    }
    enable_buffer = request.args.get("enable_buffer", "").strip().lower() in {
        "1",
        "true",
        "yes",
    }
    return ok(
        check_flow(
            flow_name,
            no_mem_conflict=no_mem_conflict,
            enable_buffer=enable_buffer,
        )
    )


@bp.get("/<flow_name>/download")
def download_flow_view(flow_name: str):
    """下载流 CSV：无论单 op 还是多 op，均返回 zip。"""
    filename, data, content_type = get_flow_download(flow_name)
    return Response(
        data,
        content_type=content_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
