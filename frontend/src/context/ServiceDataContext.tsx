import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { listAlgorithms } from '../api/algorithms'
import { listFlows } from '../api/flows'
import { listInputs } from '../api/inputs'
import type { AlgorithmSummary, FlowRecord, InputFile } from '../api/types'

interface ServiceDataValue {
  algorithms: AlgorithmSummary[]
  inputs: InputFile[]
  flows: FlowRecord[]
  loading: boolean
  refreshing: boolean
  error: unknown
  lastUpdated: Date | null
  refresh: () => Promise<void>
}

const ServiceDataContext = createContext<ServiceDataValue | null>(null)

/** 三个列表接口（算法 / input.json / flowCSV）的共享数据，主线流程页与资源页共用。 */
export function ServiceDataProvider({ children }: { children: ReactNode }) {
  const [algorithms, setAlgorithms] = useState<AlgorithmSummary[]>([])
  const [inputs, setInputs] = useState<InputFile[]>([])
  const [flows, setFlows] = useState<FlowRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const token = useRef(0)

  const refresh = useCallback(async () => {
    const current = ++token.current
    setRefreshing(true)
    try {
      const [nextAlgorithms, nextInputs, nextFlows] = await Promise.all([
        listAlgorithms(),
        listInputs(),
        listFlows(),
      ])
      if (token.current !== current) return
      setAlgorithms(nextAlgorithms)
      setInputs(nextInputs)
      setFlows(nextFlows)
      setError(null)
      setLastUpdated(new Date())
    } catch (caught) {
      if (token.current !== current) return
      setError(caught)
    } finally {
      if (token.current === current) {
        setLoading(false)
        setRefreshing(false)
      }
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const value = useMemo<ServiceDataValue>(
    () => ({
      algorithms,
      inputs,
      flows,
      loading,
      refreshing,
      error,
      lastUpdated,
      refresh,
    }),
    [algorithms, inputs, flows, loading, refreshing, error, lastUpdated, refresh],
  )

  return <ServiceDataContext.Provider value={value}>{children}</ServiceDataContext.Provider>
}

export function useServiceData(): ServiceDataValue {
  const value = useContext(ServiceDataContext)
  if (!value) throw new Error('useServiceData 必须在 ServiceDataProvider 内部使用')
  return value
}
