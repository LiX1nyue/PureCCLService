import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import type { AlgorithmSummary, CheckResult, FlowRecord, InputFile, RunResult } from '../../api/types'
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
  /** 仅本次流程上传/生成的资源（供主线流程列表展示；重置后清空） */
  sessionAlgorithms: AlgorithmSummary[]
  sessionInputs: InputFile[]
  sessionFlows: FlowRecord[]
  setAlgorithmKey: (value: string) => void
  setInputName: (value: string) => void
  setOutputName: (value: string) => void
  setFlowName: (value: string) => void
  markStepDone: (step: StepId) => void
  recordAlgorithmUpload: (name: string, version: string) => void
  recordInputUpload: (name: string) => void
  recordRun: (result: RunResult) => void
  recordCheck: (result: CheckResult) => void
  recordDownload: (name: string) => void
  /** 清空流程进度、本次流程资源与会话记录（不删除已上传到后端的文件） */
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

/** 主线流程内的选择、本次流程资源与进度状态，跨步骤切换时保持。 */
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
  const [sessionAlgorithmKeys, setSessionAlgorithmKeys] = useState<string[]>([])
  const [sessionInputNames, setSessionInputNames] = useState<string[]>([])
  const [sessionFlowNames, setSessionFlowNames] = useState<string[]>([])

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

  // 默认选中：列表变化时校验当前选择，不在列表里则回退到第一个可用项。
  // 依赖里不含选中值，避免上传/运行后“先设置选中、后刷新列表”的竞态把新选中项覆盖掉。
  useEffect(() => {
    if (loading) return
    const options = toAlgorithmOptions(algorithms)
    setAlgorithmKey((current) =>
      options.some((option) => option.key === current) ? current : (options[0]?.key ?? ''),
    )
  }, [loading, algorithms])

  useEffect(() => {
    if (loading) return
    setInputName((current) =>
      inputs.some((input) => input.name === current) ? current : (inputs[0]?.name ?? ''),
    )
  }, [loading, inputs])

  useEffect(() => {
    if (loading) return
    setFlowName((current) =>
      current && flows.some((flow) => flow.name === current) ? current : (flows[0]?.name ?? ''),
    )
  }, [loading, flows])

  const sessionAlgorithms = useMemo<AlgorithmSummary[]>(
    () =>
      algorithms
        .map((algorithm) => ({
          ...algorithm,
          versions: algorithm.versions.filter((version) =>
            sessionAlgorithmKeys.includes(algorithmKeyOf(algorithm.name, version)),
          ),
        }))
        .filter((algorithm) => algorithm.versions.length > 0),
    [algorithms, sessionAlgorithmKeys],
  )

  const sessionInputs = useMemo<InputFile[]>(
    () => inputs.filter((input) => sessionInputNames.includes(input.name)),
    [inputs, sessionInputNames],
  )

  const sessionFlows = useMemo<FlowRecord[]>(
    () => flows.filter((flow) => sessionFlowNames.includes(flow.name)),
    [flows, sessionFlowNames],
  )

  const markStepDone = useCallback((step: StepId) => {
    setCompletion((previous) => (previous[step] ? previous : { ...previous, [step]: true }))
  }, [])

  const recordAlgorithmUpload = useCallback(
    (name: string, version: string) => {
      const key = algorithmKeyOf(name, version)
      setSessionAlgorithmKeys((previous) => (previous.includes(key) ? previous : [key, ...previous]))
      setAlgorithmKey(key)
      markStepDone('upload-algorithm')
    },
    [markStepDone],
  )

  const recordInputUpload = useCallback(
    (name: string) => {
      setSessionInputNames((previous) => (previous.includes(name) ? previous : [name, ...previous]))
      setInputName(name)
      markStepDone('upload-input')
    },
    [markStepDone],
  )

  const recordRun = useCallback(
    (result: RunResult) => {
      setRuns((previous) => [result, ...previous])
      setSessionFlowNames((previous) =>
        previous.includes(result.flow_file) ? previous : [result.flow_file, ...previous],
      )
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
    setSessionAlgorithmKeys([])
    setSessionInputNames([])
    setSessionFlowNames([])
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
      sessionAlgorithms,
      sessionInputs,
      sessionFlows,
      setAlgorithmKey,
      setInputName,
      setOutputName,
      setFlowName,
      markStepDone,
      recordAlgorithmUpload,
      recordInputUpload,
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
      sessionAlgorithms,
      sessionInputs,
      sessionFlows,
      markStepDone,
      recordAlgorithmUpload,
      recordInputUpload,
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
