import { useEffect } from 'react'
import type { TextViewerState } from '../hooks/useTextViewer'
import { CodeBlock } from './CodeBlock'
import { ErrorPanel } from './ErrorPanel'
import { LoadingBlock } from './Loading'

interface ContentModalProps extends TextViewerState {
  onClose: () => void
}

/** 查看源码 / input.json / flowCSV 内容的弹窗，Esc 或点击遮罩关闭。 */
export function ContentModal({ open, title, content, loading, error, onClose }: ContentModalProps) {
  useEffect(() => {
    if (!open) return
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
      <div className="modal__backdrop" onClick={onClose} />
      <div className="modal__panel">
        <header className="modal__head">
          <h3 className="modal__title">{title}</h3>
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            关闭
          </button>
        </header>
        <div className="modal__body">
          {loading ? <LoadingBlock label="加载中…" /> : null}
          {error ? <ErrorPanel error={error} /> : null}
          {!loading && !error ? <CodeBlock>{content}</CodeBlock> : null}
        </div>
      </div>
    </div>
  )
}
