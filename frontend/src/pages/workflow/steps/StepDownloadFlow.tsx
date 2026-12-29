import { useEffect } from 'react'
import { flowDownloadUrl, getFlowContent } from '../../../api/flows'
import { Card } from '../../../components/Card'
import { CodeBlock } from '../../../components/CodeBlock'
import { ErrorPanel } from '../../../components/ErrorPanel'
import { Spinner } from '../../../components/Loading'
import { StatusBadge } from '../../../components/StatusBadge'
import { FlowTable } from '../../../components/tables/FlowTable'
import { useAsyncAction } from '../../../hooks/useAsyncAction'
import { formatBytes, formatDateTime } from '../../../utils/format'
import { countOpFiles } from '../../../utils/inputTemplate'
import { StepHeader, StepNav } from '../StepNav'
import { useWorkflow } from '../workflowState'

/** 步骤 5：下载 flowCSV（单 op → .csv，多 op → .zip）。 */
export function StepDownloadFlow() {
  const { flowName, setFlowName, checks, downloaded, recordDownload, sessionFlows, flowSelectOptions } =
    useWorkflow()
  const preview = useAsyncAction(getFlowContent)
  const { reset } = preview

  const current = flowSelectOptions.find((flow) => flow.name === flowName) ?? null
  const check = flowName ? checks[flowName] : undefined
  const opCount = preview.data ? countOpFiles(preview.data) : null

  // 切换流文件时清空上一次的预览，避免 op 数量提示与当前选择不符
  useEffect(() => {
    reset()
  }, [flowName, reset])

  const extension = opCount === null ? '' : opCount > 1 ? '.zip' : '.csv'
  const alreadyDownloaded = flowName ? downloaded.includes(flowName) : false

  return (
    <div className="step">
      <StepHeader stepId="download-flow" />

      <Card title="下载当前流文件" description="直接用链接触发浏览器下载，无需前端读取响应头。">
        <div className="form__grid">
          <label className="field">
            <span className="field__label">流文件</span>
            <select
              className="field__input"
              value={flowName}
              onChange={(event) => setFlowName(event.target.value)}
              disabled={flowSelectOptions.length === 0}
            >
              {flowSelectOptions.length === 0 ? (
                <option value="">暂无本次流程生成的 flowCSV，请先完成步骤 3</option>
              ) : null}
              {flowSelectOptions.map((flow) => (
                <option key={flow.name} value={flow.name}>
                  {flow.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {current ? (
          <dl className="meta">
            <div className="meta__item">
              <dt>算法 / 版本</dt>
              <dd>
                {current.algorithm} / {current.version}
              </dd>
            </div>
            <div className="meta__item">
              <dt>input.json</dt>
              <dd>{current.input_name || '-'}</dd>
            </div>
            <div className="meta__item">
              <dt>生成时间</dt>
              <dd>{formatDateTime(current.created_at)}</dd>
            </div>
            <div className="meta__item">
              <dt>大小</dt>
              <dd>{formatBytes(current.size)}</dd>
            </div>
            <div className="meta__item">
              <dt>检查结果</dt>
              <dd>
                {check ? (
                  <StatusBadge tone={check.passed ? 'success' : 'danger'}>
                    {check.passed ? '通过' : '未通过'}
                  </StatusBadge>
                ) : (
                  <span className="text--muted">未检查</span>
                )}
              </dd>
            </div>
          </dl>
        ) : null}

        <div className="form__actions">
          {flowName ? (
            <a
              className="btn btn--primary"
              href={flowDownloadUrl(flowName)}
              onClick={() => recordDownload(flowName)}
            >
              下载 {flowName}
              {extension}
            </a>
          ) : (
            <button type="button" className="btn btn--primary" disabled>
              下载 flowCSV
            </button>
          )}
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => void preview.run(flowName)}
            disabled={!flowName || preview.pending}
          >
            {preview.pending ? <Spinner /> : null}
            {preview.pending ? '加载中…' : '预览内容'}
          </button>
          {alreadyDownloaded ? <span className="form__note">已触发过下载</span> : null}
        </div>

        <p className="text text--muted">
          {opCount === null
            ? '单 op 运行下载得到 .csv；多 op 运行下载得到包含全部 op CSV 的 .zip。可先预览内容确认 op 数量。'
            : opCount > 1
              ? `本次运行包含 ${opCount} 个 op 文件，下载将得到 .zip。`
              : '本次运行只有 1 个 op 文件，下载将得到 .csv。'}
        </p>

        <ErrorPanel error={preview.error} />
        {preview.data ? <CodeBlock maxHeight={360}>{preview.data}</CodeBlock> : null}
      </Card>

      <Card
        title={`本次流程生成的 flowCSV（${sessionFlows.length}）`}
        description="仅显示本次流程生成的流文件；历史流可在顶部“flowCSV”查看。"
      >
        <FlowTable
          flows={sessionFlows}
          selectedName={flowName}
          checks={checks}
          onSelect={setFlowName}
          onDownload={recordDownload}
        />
      </Card>

      <StepNav current="download-flow" />
    </div>
  )
}
