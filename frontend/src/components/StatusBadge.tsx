import type { ReactNode } from 'react'
import { cx } from '../utils/format'

export type Tone = 'neutral' | 'info' | 'success' | 'danger' | 'warn'

interface StatusBadgeProps {
  tone?: Tone
  children: ReactNode
}

export function StatusBadge({ tone = 'neutral', children }: StatusBadgeProps) {
  return <span className={cx('badge', `badge--${tone}`)}>{children}</span>
}

interface EmptyStateProps {
  title: string
  hint?: string
  action?: ReactNode
}

export function EmptyState({ title, hint, action }: EmptyStateProps) {
  return (
    <div className="empty">
      <p className="empty__title">{title}</p>
      {hint ? <p className="empty__hint">{hint}</p> : null}
      {action ? <div className="empty__action">{action}</div> : null}
    </div>
  )
}
