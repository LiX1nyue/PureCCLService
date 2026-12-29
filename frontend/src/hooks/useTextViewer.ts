import { useCallback, useRef, useState } from 'react'

export interface TextViewerState {
  open: boolean
  title: string
  content: string
  loading: boolean
  error: unknown
}

const INITIAL: TextViewerState = {
  open: false,
  title: '',
  content: '',
  loading: false,
  error: null,
}

/** 文本查看弹窗的状态：打开时按需拉取内容，忽略过期的响应。 */
export function useTextViewer() {
  const [state, setState] = useState<TextViewerState>(INITIAL)
  const token = useRef(0)

  const open = useCallback(async (title: string, load: () => Promise<string>) => {
    const current = ++token.current
    setState({ open: true, title, content: '', loading: true, error: null })
    try {
      const content = await load()
      if (token.current === current) {
        setState({ open: true, title, content, loading: false, error: null })
      }
    } catch (error) {
      if (token.current === current) {
        setState({ open: true, title, content: '', loading: false, error })
      }
    }
  }, [])

  const close = useCallback(() => {
    token.current += 1
    setState((previous) => ({ ...previous, open: false }))
  }, [])

  return { state, open, close }
}
