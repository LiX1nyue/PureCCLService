import { algorithmSourceDownloadUrl } from '../../api/algorithms'
import type { AlgorithmSummary } from '../../api/types'
import { formatDateTime } from '../../utils/format'
import { EmptyState } from '../StatusBadge'

interface AlgorithmTableProps {
  algorithms: AlgorithmSummary[]
  onViewSource?: (name: string) => void
  onUse?: (name: string) => void
}

/** 算法列表：一个名称对应一个算法，可查看/下载源码或直接用于运行。 */
export function AlgorithmTable({ algorithms, onViewSource, onUse }: AlgorithmTableProps) {
  if (algorithms.length === 0) {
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
            <th>更新时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {algorithms.map((algorithm) => (
            <tr key={algorithm.name}>
              <td className="table__strong">{algorithm.name}</td>
              <td className="table__muted">{formatDateTime(algorithm.updated_at)}</td>
              <td>
                <div className="table__actions">
                  {onViewSource ? (
                    <button
                      type="button"
                      className="btn btn--link"
                      onClick={() => onViewSource(algorithm.name)}
                    >
                      查看源码
                    </button>
                  ) : null}
                  <a className="btn btn--link" href={algorithmSourceDownloadUrl(algorithm.name)}>
                    下载源码
                  </a>
                  {onUse ? (
                    <button type="button" className="btn btn--link" onClick={() => onUse(algorithm.name)}>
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
