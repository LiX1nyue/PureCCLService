import { useElapsed } from '../hooks/useElapsed'
import { formatDuration } from '../utils/format'
import { Spinner } from './Loading'

/** 检查进行中：显示已等待时间与超时提示。 */
export function CheckingStatus({ active }: { active: boolean }) {
  const elapsed = useElapsed(active)
  if (!active) return null

  return (
    <div className="running" role="status">
      <Spinner />
      <div>
        <div className="running__title">检查中… 已等待 {formatDuration(elapsed)}</div>
        <div className="running__hint">
          默认全量检查包含内存冲突校验，大流文件可能较慢（后端超时上限 100 秒）；可勾选“跳过内存冲突检查”加速。
        </div>
      </div>
    </div>
  )
}
