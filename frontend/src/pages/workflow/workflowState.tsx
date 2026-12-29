import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import type { CheckResult, RunResult } from '../../api/types'
import { useServiceData } from '../../context/ServiceDataContext'
import { toAlgorithmOptions } from '../../utils/algorithms'
import { algorithmKeyOf } from '../../utils/names'
import type { StepId } from './steps'

interface WorkflowValue {
  algorithmKey: string
  inputName: string
  outputName: string
  flowName: string
  checks: Record<string, CheckResult>
  downloaded: string[]
  runs: RunResult[]
  /** 各步骤是否已完成，用于右侧流程条标识进度（可由“重置流程”清空） */
  completion: Record<StepId, boolean>
  setAlgorithmKey: (value: string) => void
  setInputName: (value: string) => void
  setOutputName: (value: string) => void
  setFlowName: (value: string) => void
  markStepDone: (step: StepId) => void
  recordRun: (result: RunResult) => void
  recordCheck: (result: CheckResult) => void
  recordDownload: (name: string) => void
  /** 清空流程进度（不删除已上传的算法 / input / flow 文件） */
  resetWorkflow: () => void
}

const EMPTY_PROGRESS: Record<StepId, boolean> = {
  'upload-algorithm': false,
  'upload-input': false,
  'generate-flow': false,
  'check-flow': false,
  'download-flow': false,
}

const WorkflowContext = createContext<WorkflowValue | null>(null)

/** 主线流程内的选择与进度状态，跨步骤切换时保持。 */
export function WorkflowProvider({ children }: { children: ReactNode }) {
  const { algorithms, inputs, flows, loading } = useServiceData()
  const [searchParams] = useSearchParams()

  const [algorithmKey, setAlgorithmKey] = useState('')
  const [inputName, setInputName] = useState('')
  const [outputName, setOutputName] = useState('')
  const [flowName, setFlowName] = useState('')
  const [checks, setChecks] = useState<Record<string, CheckResult>>({})
  const [downloaded, setDownloaded] = useState<string[]>([])
  const [runs, setRuns] = useState<RunResult[]>([])
  const [completion, setCompletion] = useState<Record<StepId, boolean>>(EMPTY_PROGRESS)
  const progressInitialized = useRef(false)

  // 从资源页跳转过来时可带参数：?algorithm=&version= / ?input= / ?flow=
  useEffect(() => {
    const algorithm = searchParams.get('algorithm')
    const version = searchParams.get('version')
    if (algorithm && version) setAlgorithmKey(algorithmKeyOf(algorithm, version))
    const input = searchParams.get('input')
    if (input) setInputName(input)
    const flow = searchParams.get('flow')
    if (flow) setFlowName(flow)
  }, [searchParams])

  // 首次加载完列表后，按已有资源初始化步骤 1~3 的完成状态；重置后不再自动回填
  useEffect(() => {
    if (loading || progressInitialized.current) return
    progressInitialized.current = true
    setCompletion({
      'upload-algorithm': algorithms.length > 0,
      'upload-input': inputs.length > 0,
      'generate-flow': flows.length > 0,
      'check-flow': false,
      'download-flow': false,
    })
  }, [loading, algorithms.length, inputs.length, flows.length])

  // 默认选中：当前选择不在列表里时回退到第一个可用项
  useEffect(() => {
    const options = toAlgorithmOptions(algorithms)
    if (!options.some((option) => option.key === algorithmKey)) {
      setAlgorithmKey(options[0]?.key ?? '')
    }
  }, [algorithms, algorithmKey])

  useEffect(() => {
    if (!inputs.some((input) => input.name === inputName)) {
      setInputName(inputs[0]?.name ?? '')
    }
  }, [inputs, inputName])

  useEffect(() => {
    if (!flows.some((flow) => flow.name === flowName)) {
      setFlowName(flows[0]?.name ?? '')
    }
  }, [flows, flowName])

  const markStepDone = useCallback((step: StepId) => {
    setCompletion((previous) => (previous[step] ? previous : { ...previous, [step]: true }))
  }, [])

  const recordRun = useCallback(
    (result: RunResult) => {
      setRuns((previous) => [result, ...previous])
      setFlowName(result.flow_file)
      markStepDone('generate-flow')
    },
    [markStepDone],
  )

  const recordCheck = useCallback(
    (result: CheckResult) => {
      setChecks((previous) => ({ ...previous, [result.flow_file]: result }))
      markStepDone('check-flow')
    },
    [markStepDone],
  )

  const recordDownload = useCallback(
    (name: string) => {
      setDownloaded((previous) => (previous.includes(name) ? previous : [...previous, name]))
      markStepDone('download-flow')
    },
    [markStepDone],
  )

  const resetWorkflow = useCallback(() => {
    setCompletion({ ...EMPTY_PROGRESS })
    setChecks({})
    setDownloaded([])
    setRuns([])
    setOutputName('')
    const options = toAlgorithmOptions(algorithms)
    setAlgorithmKey(options[0]?.key ?? '')
    setInputName(inputs[0]?.name ?? '')
    setFlowName(flows[0]?.name ?? '')
  }, [algorithms, inputs, flows])

  const value = useMemo<WorkflowValue>(
    () => ({
      algorithmKey,
      inputName,
      outputName,
      flowName,
      checks,
      downloaded,
      runs,
      completion,
      setAlgorithmKey,
      setInputName,
      setOutputName,
      setFlowName,
      markStepDone,
      recordRun,
      recordCheck,
      recordDownload,
      resetWorkflow,
    }),
    [
      algorithmKey,
      inputName,
      outputName,
      flowName,
      checks,
      downloaded,
      runs,
      completion,
      markStepDone,
      recordRun,
      recordCheck,
      recordDownload,
      resetWorkflow,
    ],
  )

  return <WorkflowContext.Provider value={value}>{children}</WorkflowContext.Provider>
}

export function useWorkflow(): WorkflowValue {
  const value = useContext(WorkflowContext)
  if (!value) throw new Error('useWorkflow 必须在 WorkflowProvider 内部使用')
  return value
}
