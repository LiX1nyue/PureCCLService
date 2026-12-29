import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { getAlgorithmSource, runAlgorithm } from '../api/algorithms'
import { checkFlow, getFlowContent } from '../api/flows'
import { getInputContent } from '../api/inputs'
import type {
  AlgorithmUploadResult,
  CheckResult,
  InputFile,
  RunRequest,
  RunResult,
} from '../api/types'
import { Card, PageHeader } from '../components/Card'
import { CheckResultView } from '../components/CheckResultView'
import { ContentModal } from '../components/ContentModal'
import { ErrorPanel } from '../components/ErrorPanel'
import { AlgorithmUploadForm } from '../components/forms/AlgorithmUploadForm'
import { InputUploadForm } from '../components/forms/InputUploadForm'
import { Spinner } from '../components/Loading'
import { AlgorithmTable } from '../components/tables/AlgorithmTable'
import { FlowTable } from '../components/tables/FlowTable'
import { InputTable } from '../components/tables/InputTable'
import { useServiceData } from '../context/ServiceDataContext'
import { useAsyncAction } from '../hooks/useAsyncAction'
import { useElapsed } from '../hooks/useElapsed'
import { useTextViewer } from '../hooks/useTextViewer'
import { toAlgorithmOptions } from '../utils/algorithms'
import { formatDateTime, formatDuration } from '../utils/format'
import { downloadInputTemplate } from '../utils/inputTemplate'
import { algorithmKeyOf, parseAlgorithmKey, validateName } from '../utils/names'

/**
 * 快速运行页：把上传算法、上传 input.json、生成流矩阵放在同一页面，
 * 交互方式与极简前端一致，但保留统一的错误/日志/检查结果展示。
 */
export default function QuickRunPage() {
  const { algorithms, inputs, flows, refresh } = useServiceData()
  const navigate = useNavigate()
  const viewer = useTextViewer()

  const [algorithmKey, setAlgorithmKey] = useState('')
  const [inputName, setInputName] = useState('')
  const [outputName, setOutputName] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const [lastRun, setLastRun] = useState<RunResult | null>(null)
  const [uploadedAlgorithm, setUploadedAlgorithm] = useState<AlgorithmUploadResult | null>(null)
  const [uploadedInput, setUploadedInput] = useState<InputFile | null>(null)
  const [checks, setChecks] = useState<Record<string, CheckResult>>({})
  const [checkingName, setCheckingName] = useState<string | null>(null)
  const [selectedCheck, setSelectedCheck] = useState<string | null>(null)

  const run = useAsyncAction(runAlgorithm)
  const check = useAsyncAction(checkFlow)
  const elapsed = useElapsed(run.pending)
  const runCardRef = useRef<HTMLDivElement>(null)

  const options = useMemo(() => toAlgorithmOptions(algorithms), [algorithms])

  useEffect(() => {
    if (!options.some((option) => option.key === algorithmKey)) {
      setAlgorithmKey(options[0]?.key ?? '')
    }
  }, [options, algorithmKey])

  useEffect(() => {
    if (!inputs.some((input) => input.name === inputName)) {
      setInputName(inputs[0]?.name ?? '')
    }
  }, [inputs, inputName])

  function scrollToRun() {
    runCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function handleAlgorithmUploaded(result: AlgorithmUploadResult) {
    setUploadedAlgorithm(result)
    setAlgorithmKey(algorithmKeyOf(result.name, result.version))
    await refresh()
  }

  async function handleInputUploaded(result: InputFile) {
    setUploadedInput(result)
    setInputName(result.name)
    await refresh()
  }

  async function handleRun(event: FormEvent) {
    event.preventDefault()
    setLocalError(null)

    const target = parseAlgorithmKey(algorithmKey)
    if (!target) {
      setLocalError('请先上传并选择算法版本')
      return
    }
    if (!inputName) {
      setLocalError('请先上传并选择 input.json')
      return
    }
    const trimmedOutput = outputName.trim()
    if (trimmedOutput) {
      const outputError = validateName(trimmedOutput, '输出流文件名')
      if (outputError) {
        setLocalError(outputError)
        return
      }
    }

    const payload: RunRequest = { input_name: inputName }
    if (trimmedOutput) payload.output_name = trimmedOutput

    const result = await run.run(target.name, target.version, payload)
    if (result) {
      setLastRun(result)
      setOutputName('')
      await refresh()
    }
  }

  async function handleCheck(name: string) {
    setSelectedCheck(name)
    setCheckingName(name)
    const result = await check.run(name)
    setCheckingName(null)
    if (result) setChecks((previous) => ({ ...previous, [result.flow_file]: result }))
  }

  const currentCheck = selectedCheck ? checks[selectedCheck] : undefined

  return (
    <div className="page">
      <PageHeader
        title="快速运行"
        description="在一个页面里依次完成：上传算法 → 上传 input.json → 生成流矩阵，无需切换步骤。"
        actions={
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => navigate('/workflow/generate-flow')}
          >
            前往主线流程
          </button>
        }
      />

      <Card
        title="① 上传算法"
        description="填写算法名、版本并选择 .cpp 文件，后端同步编译。"
      >
        <AlgorithmUploadForm onUploaded={handleAlgorithmUploaded} />
        {uploadedAlgorithm ? (
          <p className="text">
            上传成功：<code>{uploadedAlgorithm.name}</code> / <code>{uploadedAlgorithm.version}</code>
            （{formatDateTime(uploadedAlgorithm.updated_at)}）
          </p>
        ) : null}
        <AlgorithmTable
          algorithms={algorithms}
          onViewSource={(name, version) => {
            void viewer.open(`算法源码：${name} / ${version}`, () => getAlgorithmSource(name, version))
          }}
          onUse={(name, version) => {
            setAlgorithmKey(algorithmKeyOf(name, version))
            scrollToRun()
          }}
        />
      </Card>

      <Card
        title="② 上传 input.json"
        description="上传描述集群拓扑与算子列表的 JSON 文件，可选自定义名称。"
        actions={
          <button type="button" className="btn btn--ghost" onClick={downloadInputTemplate}>
            下载示例模板
          </button>
        }
      >
        <InputUploadForm onUploaded={handleInputUploaded} />
        {uploadedInput ? (
          <p className="text">
            上传成功：<code>{uploadedInput.name}.json</code>（{formatDateTime(uploadedInput.updated_at)}）
          </p>
        ) : null}
        <InputTable
          inputs={inputs}
          selectedName={inputName}
          onView={(name) => {
            void viewer.open(`input.json：${name}`, () => getInputContent(name))
          }}
          onUse={(name) => {
            setInputName(name)
            scrollToRun()
          }}
        />
      </Card>

      <div ref={runCardRef} className="quick-run__anchor">
        <Card
          title="③ 生成流矩阵（flowCSV）"
          description="选择算法版本与 input.json 运行；大输入可能需要数分钟，期间请勿重复提交。"
        >
          <form className="form" onSubmit={(event) => void handleRun(event)}>
            <div className="form__grid">
              <label className="field">
                <span className="field__label">算法版本</span>
                <select
                  className="field__input"
                  value={algorithmKey}
                  onChange={(event) => setAlgorithmKey(event.target.value)}
                  disabled={options.length === 0}
                >
                  {options.length === 0 ? <option value="">暂无算法，请先完成 ① 上传算法</option> : null}
                  {options.map((option) => (
                    <option key={option.key} value={option.key}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span className="field__label">input.json</span>
                <select
                  className="field__input"
                  value={inputName}
                  onChange={(event) => setInputName(event.target.value)}
                  disabled={inputs.length === 0}
                >
                  {inputs.length === 0 ? (
                    <option value="">暂无 input.json，请先完成 ② 上传 input.json</option>
                  ) : null}
                  {inputs.map((input) => (
                    <option key={input.name} value={input.name}>
                      {input.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field field--wide">
                <span className="field__label">输出流文件名（可选）</span>
                <input
                  className="field__input"
                  value={outputName}
                  onChange={(event) => setOutputName(event.target.value)}
                  placeholder="不填由后端生成唯一名称"
                  autoComplete="off"
                />
                <span className="field__hint">指定名称已存在时返回 409 冲突</span>
              </label>
            </div>

            {localError ? (
              <div className="alert alert--error" role="alert">
                <div className="alert__head">
                  <span className="alert__title">{localError}</span>
                </div>
              </div>
            ) : null}
            <ErrorPanel error={run.error} />

            {run.pending ? (
              <div className="running" role="status">
                <Spinner />
                <div>
                  <div className="running__title">运行中… 已用时 {formatDuration(elapsed)}</div>
                  <div className="running__hint">
                    大输入（如 1024 rank）可能需要数分钟，最长超时 1800 秒。请求期间请勿重复提交或关闭页面。
                  </div>
                </div>
              </div>
            ) : null}

            <div className="form__actions">
              <button
                type="submit"
                className="btn btn--primary"
                disabled={run.pending || options.length === 0 || inputs.length === 0}
              >
                {run.pending ? <Spinner /> : null}
                {run.pending ? '运行中…' : '运行并生成 flowCSV'}
              </button>
            </div>
          </form>

          {lastRun ? (
            <div className="alert alert--success" role="status">
              <div className="alert__head">
                <span className="alert__title">生成成功</span>
              </div>
              <p className="text">
                流文件 <code>{lastRun.flow_file}</code>（{lastRun.algorithm} / {lastRun.version}，input：
                {lastRun.input_name ?? '-'}，{formatDateTime(lastRun.created_at)}）。
              </p>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() => {
                    void viewer.open(`flowCSV：${lastRun.flow_file}`, () => getFlowContent(lastRun.flow_file))
                  }}
                >
                  查看内容
                </button>
                <button
                  type="button"
                  className="btn btn--ghost"
                  onClick={() =>
                    navigate(`/workflow/check-flow?flow=${encodeURIComponent(lastRun.flow_file)}`)
                  }
                >
                  在主线流程中检验
                </button>
              </div>
            </div>
          ) : null}
        </Card>
      </div>

      <Card
        title={`已生成的 flowCSV（${flows.length}）`}
        description="可查看内容、直接检查或下载（单 op → .csv，多 op → .zip）。"
      >
        <FlowTable
          flows={flows}
          selectedName={selectedCheck ?? lastRun?.flow_file}
          checks={checks}
          checkingName={checkingName}
          onSelect={setSelectedCheck}
          onView={(name) => {
            void viewer.open(`flowCSV：${name}`, () => getFlowContent(name))
          }}
          onCheck={(name) => void handleCheck(name)}
        />
        {check.error ? <ErrorPanel error={check.error} /> : null}
        {currentCheck ? <CheckResultView result={currentCheck} /> : null}
      </Card>

      <ContentModal {...viewer.state} onClose={viewer.close} />
    </div>
  )
}
