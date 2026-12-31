import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { runAlgorithm } from '../../../api/algorithms'
import { getFlowContent } from '../../../api/flows'
import type { RunRequest, RunResult } from '../../../api/types'
import { Card } from '../../../components/Card'
import { ContentModal } from '../../../components/ContentModal'
import { ErrorPanel } from '../../../components/ErrorPanel'
import { Spinner } from '../../../components/Loading'
import { FlowTable } from '../../../components/tables/FlowTable'
import { useServiceData } from '../../../context/ServiceDataContext'
import { useAsyncAction } from '../../../hooks/useAsyncAction'
import { useElapsed } from '../../../hooks/useElapsed'
import { useTextViewer } from '../../../hooks/useTextViewer'
import { toAlgorithmOptions } from '../../../utils/algorithms'
import { formatDateTime, formatDuration } from '../../../utils/format'
import { parseAlgorithmKey, validateName } from '../../../utils/names'
import { StepHeader, StepNav } from '../StepNav'
import { useWorkflow } from '../workflowState'

/** 步骤 3：选定算法版本 + input.json，生成 flowCSV。 */
export function StepGenerateFlow() {
  const { algorithms, inputs, refresh } = useServiceData()
  const {
    algorithmKey,
    setAlgorithmKey,
    inputName,
    setInputName,
    outputName,
    setOutputName,
    flowName,
    setFlowName,
    sessionFlows,
    recordRun,
  } = useWorkflow()
  const navigate = useNavigate()
  const viewer = useTextViewer()

  const [localError, setLocalError] = useState<string | null>(null)
  const [enableBuffer, setEnableBuffer] = useState(false)
  const [result, setResult] = useState<RunResult | null>(null)
  const run = useAsyncAction(runAlgorithm)
  const elapsed = useElapsed(run.pending)

  const options = useMemo(() => toAlgorithmOptions(algorithms), [algorithms])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setLocalError(null)

    const target = parseAlgorithmKey(algorithmKey)
    if (!target) {
      setLocalError('请先选择算法版本')
      return
    }
    if (!inputName) {
      setLocalError('请先选择 input.json')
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
    if (enableBuffer) payload.enable_buffer = true

    const runResult = await run.run(target.name, target.version, payload)
    if (runResult) {
      setResult(runResult)
      recordRun(runResult)
      setOutputName('')
      await refresh()
    }
  }

  return (
    <div className="step">
      <StepHeader stepId="generate-flow" />

      <Card
        title="运行配置"
        description="后端会调用 PureCCL 运行算法，一次运行可能生成多个 op CSV；运行可能耗时较长。"
      >
        <form className="form" onSubmit={(event) => void handleSubmit(event)}>
          <div className="form__grid">
            <label className="field">
              <span className="field__label">算法版本</span>
              <select
                className="field__input"
                value={algorithmKey}
                onChange={(event) => setAlgorithmKey(event.target.value)}
                disabled={options.length === 0}
              >
                {options.length === 0 ? <option value="">暂无算法，请先完成步骤 1</option> : null}
                {options.map((option) => (
                  <option key={option.key} value={option.key}>
                    {option.label}
                  </option>
                ))}
              </select>
              <span className="field__hint">来自已上传并编译成功的算法版本</span>
            </label>

            <label className="field">
              <span className="field__label">input.json</span>
              <select
                className="field__input"
                value={inputName}
                onChange={(event) => setInputName(event.target.value)}
                disabled={inputs.length === 0}
              >
                {inputs.length === 0 ? <option value="">暂无 input.json，请先完成步骤 2</option> : null}
                {inputs.map((input) => (
                  <option key={input.name} value={input.name}>
                    {input.name}
                  </option>
                ))}
              </select>
              <span className="field__hint">运行前会校验 PureCCL 输入结构</span>
            </label>

            <label className="field field--wide">
              <span className="field__label">输出流文件名（可选）</span>
              <input
                className="field__input"
                value={outputName}
                onChange={(event) => setOutputName(event.target.value)}
                placeholder="不填由后端生成唯一名称，如 allreduce_v1_20261229_101500_a1b2c3d4.flow"
                autoComplete="off"
              />
              <span className="field__hint">指定名称时若已存在会返回 409 冲突</span>
            </label>
          </div>

          <div className="checkbox-row">
            <label
              className="checkbox"
              title="调用 algo_manager run 时开启 --enable-buffer（缓冲区大小等于各 op 的 data_size）"
            >
              <input
                type="checkbox"
                checked={enableBuffer}
                onChange={(event) => setEnableBuffer(event.target.checked)}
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
              {run.pending ? '运行中…' : '运行并生成 flowCSV'}
            </button>
          </div>
        </form>
      </Card>

      {result ? (
        <Card title="生成成功">
          <p className="text">
            流文件 <code>{result.flow_file}</code> 已生成（{result.algorithm} / {result.version}，input：
            {result.input_name ?? '-'}，{formatDateTime(result.created_at)}）。
          </p>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => navigate('/workflow/check-flow')}
            >
              下一步：检验 flowCSV
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                void viewer.open(`flowCSV：${result.flow_file}`, () => getFlowContent(result.flow_file))
              }}
            >
              查看内容
            </button>
          </div>
        </Card>
      ) : null}

      <Card
        title={`本次流程生成的 flowCSV（${sessionFlows.length}）`}
        description="仅显示本次流程生成的流文件；历史流可在顶部“flowCSV”查看。点击“选中”可把它设为后续检验、下载步骤的当前流文件。"
      >
        <FlowTable
          flows={sessionFlows}
          selectedName={flowName}
          onSelect={setFlowName}
          onView={(name) => {
            void viewer.open(`flowCSV：${name}`, () => getFlowContent(name))
          }}
        />
      </Card>

      <StepNav current="generate-flow" />

      <ContentModal {...viewer.state} onClose={viewer.close} />
    </div>
  )
}
