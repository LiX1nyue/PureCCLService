import { inputDownloadUrl } from '../../api/inputs'
import type { InputFile } from '../../api/types'
import { formatBytes, formatDateTime } from '../../utils/format'
import { EmptyState } from '../StatusBadge'

interface InputTableProps {
  inputs: InputFile[]
  onView?: (name: string) => void
  onUse?: (name: string) => void
  selectedName?: string
}

export function InputTable({ inputs, onView, onUse, selectedName }: InputTableProps) {
  if (inputs.length === 0) {
    return <EmptyState title="还没有 input.json" hint="上传描述集群拓扑与算子列表的 JSON 文件。" />
  }

  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>名称</th>
            <th>大小</th>
            <th>更新时间</th>
            <th>操作</th>
          </tr>
        </thead>
        <tbody>
          {inputs.map((input) => (
            <tr key={input.name} className={input.name === selectedName ? 'is-selected' : undefined}>
              <td className="table__strong">{input.name}</td>
              <td className="table__muted">{formatBytes(input.size)}</td>
              <td className="table__muted">{formatDateTime(input.updated_at)}</td>
              <td>
                <div className="table__actions">
                  {onView ? (
                    <button type="button" className="btn btn--link" onClick={() => onView(input.name)}>
                      查看内容
                    </button>
                  ) : null}
                  <a className="btn btn--link" href={inputDownloadUrl(input.name)}>
                    下载
                  </a>
                  {onUse ? (
                    <button type="button" className="btn btn--link" onClick={() => onUse(input.name)}>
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
