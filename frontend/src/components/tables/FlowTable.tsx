import { flowDownloadUrl } from '../../api/flows'
import type { CheckResult, FlowRecord } from '../../api/types'
import { formatBytes, formatDateTime } from '../../utils/format'
import { EmptyState, StatusBadge } from '../StatusBadge'

interface FlowTableProps {
  flows: FlowRecord[]
  selectedName?: string
  checks?: Record<string, CheckResult>
  checkingName?: string | null
  onSelect?: (name: string) => void
  onView?: (name: string) => void
  onCheck?: (name: string) => void
  onDownload?: (name: string) => void
}

export function FlowTable({
  flows,
  selectedName,
  checks,
  checkingName,
  onSelect,
  onView,
  onCheck,
  onDownload,
}: FlowTableProps) {
  if (flows.length === 0) {
    return <EmptyState title="还没有 flowCSV" hint="选择算法版本与 input.json 运行一次即可生成流矩阵。" />
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>流文件名</th>
            <th>算法 / 版本</th>
            <th>input.json</th>
            <th>生成时间</th>
            <th>大小</th>
            <th>检查结果</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {flows.map((flow) => {
            const check = checks?.[flow.name]
            return (
              <tr key={flow.name} className={flow.name === selectedName ? 'is-selected' : undefined}>
                <td className="table__strong">{flow.name}</td>
                <td>
                  {flow.algorithm} / {flow.version}
                </td>
                <td className="table__muted">{flow.input_name || '-'}</td>
                <td className="table__muted">{formatDateTime(flow.created_at)}</td>
                <td className="table__muted">{formatBytes(flow.size)}</td>
                <td>
                  {check ? (
                    <StatusBadge tone={check.passed ? 'success' : 'danger'}>
                      {check.passed ? '通过' : '未通过'}
                    </StatusBadge>
                  ) : (
                    <span className="table__muted">未检查</span>
                  )}
                </td>
                <td>
                  <div className="table__actions">
                    {onSelect ? (
                      <button type="button" className="btn btn--link" onClick={() => onSelect(flow.name)}>
                        选中
                      </button>
                    ) : null}
                    {onView ? (
                      <button type="button" className="btn btn--link" onClick={() => onView(flow.name)}>
                        查看
                      </button>
                    ) : null}
                    {onCheck ? (
                      <button
                        type="button"
                        className="btn btn--link"
                        onClick={() => onCheck(flow.name)}
                        disabled={checkingName === flow.name}
                      >
                        {checkingName === flow.name ? '检查中…' : '检查'}
                      </button>
                    ) : null}
                    <a
                      className="btn btn--link"
                      href={flowDownloadUrl(flow.name)}
                      onClick={() => onDownload?.(flow.name)}
                    >
                      下载
                    </a>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
