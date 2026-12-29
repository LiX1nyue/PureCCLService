import { algorithmSourceDownloadUrl } from '../../api/algorithms'
import type { AlgorithmSummary } from '../../api/types'
import { cx, formatDateTime } from '../../utils/format'
import { EmptyState } from '../StatusBadge'

interface AlgorithmTableProps {
  algorithms: AlgorithmSummary[]
  onViewSource?: (name: string, version: string) => void
  onUse?: (name: string, version: string) => void
}

interface AlgorithmRow {
  name: string
  version: string
  updatedAt: string
  groupStart: boolean
}

function toRows(algorithms: AlgorithmSummary[]): AlgorithmRow[] {
  return algorithms.flatMap((algorithm) =>
    algorithm.versions.map((version, index) => ({
      name: algorithm.name,
      version,
      updatedAt: algorithm.updated_at,
      groupStart: index === 0,
    })),
  )
}

/** 算法列表：按 name + version 展开，可查看/下载源码或直接用于运行。 */
export function AlgorithmTable({ algorithms, onViewSource, onUse }: AlgorithmTableProps) {
  const rows = toRows(algorithms)
  if (rows.length === 0) {
    return (
      <EmptyState
        title="还没有算法"
        hint="上传一个继承 CCLBase 的 PureCCL 单文件算法即可开始。"
      />
    )
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>算法名</th>
            <th>版本</th>
            <th>更新时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.name}/${row.version}`} className={cx(row.groupStart && 'is-group-start')}>
              <td className="table__strong">{row.name}</td>
              <td>
                <span className="chip">{row.version}</span>
              </td>
              <td className="table__muted">{formatDateTime(row.updatedAt)}</td>
              <td>
                <div className="table__actions">
                  {onViewSource ? (
                    <button
                      type="button"
                      className="btn btn--link"
                      onClick={() => onViewSource(row.name, row.version)}
                    >
                      查看源码
                    </button>
                  ) : null}
                  <a className="btn btn--link" href={algorithmSourceDownloadUrl(row.name, row.version)}>
                    下载源码
                  </a>
                  {onUse ? (
                    <button type="button" className="btn btn--link" onClick={() => onUse(row.name, row.version)}>
                      用于运行
                    </button>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
