import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { runAlgorithm } from '../api/algorithms'
import { checkFlow, getFlowContent } from '../api/flows'
import type { CheckResult, RunRequest, RunResult } from '../api/types'
import { Card, PageHeader } from '../components/Card'
import { CheckOptionsToggle } from '../components/CheckOptionsToggle'
import { CheckingStatus } from '../components/CheckingStatus'
import { CheckResultView } from '../components/CheckResultView'
import { ContentModal } from '../components/ContentModal'
import { ErrorPanel } from '../components/ErrorPanel'
import { Spinner } from '../components/Loading'
import { FlowTable } from '../components/tables/FlowTable'
import { useServiceData } from '../context/ServiceDataContext'
import { useAsyncAction } from '../hooks/useAsyncAction'
import { useElapsed } from '../hooks/useElapsed'
import { useTextViewer } from '../hooks/useTextViewer'
import { toAlgorithmOptions } from '../utils/algorithms'
import { formatDateTime, formatDuration } from '../utils/format'
import { parseAlgorithmKey, validateName } from '../utils/names'

/**
 * 生成流矩阵页：选择已上传的算法版本与 input.json 运行，生成并管理 flowCSV。
 * 上传算法 / input.json 请前往“算法库”“input.json”页面或主线流程。
 */
export default function GenerateFlowPage() {
  const { algorithms, inputs, flows, refresh } = useServiceData()
  const navigate = useNavigate()
  const viewer = useTextViewer()

  const [algorithmKey, setAlgorithmKey] = useState('')
  const [inputName, setInputName] = useState('')
  const [outputName, setOutputName] = useState('')
  const [runEnableBuffer, setRunEnableBuffer] = useState(false)
  const [localError, setLocalError] = useState<string | null>(null)
  const [lastRun, setLastRun] = useState<RunResult | null>(null)
  const [checks, setChecks] = useState<Record<string, CheckResult>>({})
  const [checkingName, setCheckingName] = useState<string | null>(null)
  const [selectedCheck, setSelectedCheck] = useState<string | null>(null)
  const [skipMemConflict, setSkipMemConflict] = useState(false)
  const [enableBuffer, setEnableBuffer] = useState(false)

  const run = useAsyncAction(runAlgorithm)
  const check = useAsyncAction(checkFlow)
  const elapsed = useElapsed(run.pending)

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

  async function handleRun(event: FormEvent) {
    event.preventDefault()
    setLocalError(null)

    const target = parseAlgorithmKey(algorithmKey)
    if (!target) {
      setLocalError('请先选择算法版本（如暂无算法，请先在“算法库”上传）')
      return
    }
    if (!inputName) {
      setLocalError('请先选择 input.json（如暂无文件，请先在“input.json”页面上传）')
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
    if (runEnableBuffer) payload.enable_buffer = true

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
    const result = await check.run(name, { skipMemConflict, enableBuffer })
    setCheckingName(null)
    if (result) setChecks((previous) => ({ ...previous, [result.flow_file]: result }))
  }

  const currentCheck = selectedCheck ? checks[selectedCheck] : undefined

  return (
    <div className="page">
      <PageHeader
        title="生成流矩阵"
        description="选择已上传的算法版本与 input.json 运行，生成 flowCSV 流矩阵，并可查看、检查或下载。"
        actions={
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => navigate('/workflow/upload-algorithm')}
          >
            前往主线流程
          </button>
        }
      />

      <Card
        title="运行配置"
        description="后端会调用 PureCCL 运行算法，一次运行可能生成多个 op CSV；大输入可能需要数分钟，期间请勿重复提交。"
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
                {options.length === 0 ? <option value="">暂无算法，请先在“算法库”上传</option> : null}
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
                {inputs.length === 0 ? <option value="">暂无 input.json，请先在“input.json”页面上传</option> : null}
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

          <div className="checkbox-row">
            <label
              className="checkbox"
              title="调用 algo_manager run 时开启 --enable-buffer（缓冲区大小等于各 op 的 data_size）"
            >
              <input
                type="checkbox"
                checked={runEnableBuffer}
                onChange={(event) => setRunEnableBuffer(event.target.checked)}
                disabled={run.pending}
              />
              <span>带缓冲区运行（缓冲区大小为 data_size）</span>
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

      <Card
        title={`已生成的 flowCSV（${flows.length}）`}
        description="可查看内容、直接检查或下载（始终下载 .zip 压缩包）。"
      >
        <CheckOptionsToggle
          skipMemConflict={skipMemConflict}
          enableBuffer={enableBuffer}
          onChange={setSkipMemConflict}
          onEnableBufferChange={setEnableBuffer}
          disabled={check.pending}
        />
        <CheckingStatus active={check.pending} />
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
