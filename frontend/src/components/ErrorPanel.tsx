import { describeError } from '../api/errors'

interface ErrorPanelProps {
  error: unknown
  title?: string
}

/** 统一错误展示：标题 + 状态码提示 + 校验明细 / 编译日志 / 运行日志。 */
export function ErrorPanel({ error, title }: ErrorPanelProps) {
  if (!error) return null
  const info = describeError(error)

  return (
    <div className="alert alert--error" role="alert">
      <div className="alert__head">
        <span className="alert__title">{title ?? info.title}</span>
        {info.status !== undefined ? <span className="alert__status">HTTP {info.status}</span> : null}
      </div>
      {info.hint ? <p className="alert__hint">{info.hint}</p> : null}
      {info.sections.map((section) => (
        <div className="alert__section" key={section.label}>
          <div className="alert__section-label">{section.label}</div>
          {section.kind === 'list' && Array.isArray(section.value) ? (
            <ul className="alert__list">
              {section.value.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <pre className="code code--compact">{String(section.value)}</pre>
          )}
        </div>
      ))}
    </div>
  )
}
