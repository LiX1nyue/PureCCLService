import { useCallback, useEffect, useRef, useState } from 'react'

export interface AsyncAction<Args extends unknown[], Result> {
  run: (...args: Args) => Promise<Result | undefined>
  pending: boolean
  error: unknown
  data: Result | null
  reset: () => void
}

/**
 * 包装一次性的异步操作：
 * - 运行期间 `pending=true`，并用 ref 拦截并发调用，避免重复提交；
 * - 不做任何自动重试（后端编译/运行耗时较长，重试会放大负载）；
 * - 组件卸载后不再更新 state。
 */
export function useAsyncAction<Args extends unknown[], Result>(
  action: (...args: Args) => Promise<Result>,
): AsyncAction<Args, Result> {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [data, setData] = useState<Result | null>(null)
  const inFlight = useRef(false)
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const run = useCallback(
    async (...args: Args): Promise<Result | undefined> => {
      if (inFlight.current) return undefined
      inFlight.current = true
      setPending(true)
      setError(null)
      try {
        const result = await action(...args)
        if (mounted.current) setData(result)
        return result
      } catch (caught) {
        if (mounted.current) setError(caught)
        return undefined
      } finally {
        inFlight.current = false
        if (mounted.current) setPending(false)
      }
    },
    [action],
  )

  const reset = useCallback(() => {
    setError(null)
    setData(null)
  }, [])

  return { run, pending, error, data, reset }
}
