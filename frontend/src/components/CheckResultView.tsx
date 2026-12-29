import type { CheckResult } from '../api/types'
import { cx } from '../utils/format'
import { CodeBlock } from './CodeBlock'
import { StatusBadge } from './StatusBadge'

/** checker 结果：passed 决定通过/未通过，check_info 用等宽文本展示。 */
export function CheckResultView({ result }: { result: CheckResult }) {
  return (
    <div className={cx('check-result', result.passed ? 'is-pass' : 'is-fail')}>
      <div className="check-result__head">
        <StatusBadge tone={result.passed ? 'success' : 'danger'}>
          {result.passed ? '检查通过' : '检查未通过'}
        </StatusBadge>
        <span className="check-result__name">{result.flow_file}</span>
      </div>
      <CodeBlock>{result.check_info}</CodeBlock>
    </div>
  )
}
