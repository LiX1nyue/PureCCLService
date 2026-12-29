import { useEffect, useRef, useState } from 'react'

interface CodeBlockProps {
  children: string
  maxHeight?: number
}

/** 等宽文本展示（源码、CSV、check_info），带复制按钮。 */
export function CodeBlock({ children, maxHeight }: CodeBlockProps) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(children)
      setCopied(true)
      timer.current = window.setTimeout(() => setCopied(false), 1500)
    } catch {
      setCopied(false)
    }
  }

  return (
    <div className="codeblock">
      <button type="button" className="codeblock__copy" onClick={() => void handleCopy()}>
        {copied ? '已复制' : '复制'}
      </button>
      <pre className="code" style={maxHeight ? { maxHeight } : undefined}>
        {children}
      </pre>
    </div>
  )
}
