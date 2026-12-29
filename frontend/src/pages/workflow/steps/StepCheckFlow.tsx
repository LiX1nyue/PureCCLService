import { useState } from 'react'
import { checkFlow, getFlowContent } from '../../../api/flows'
import type { CheckResult } from '../../../api/types'
import { Card } from '../../../components/Card'
import { CheckResultView } from '../../../components/CheckResultView'
import { ContentModal } from '../../../components/ContentModal'
import { ErrorPanel } from '../../../components/ErrorPanel'
import { Spinner } from '../../../components/Loading'
import { FlowTable } from '../../../components/tables/FlowTable'
import { useAsyncAction } from '../../../hooks/useAsyncAction'
import { useTextViewer } from '../../../hooks/useTextViewer'
import { StepHeader, StepNav } from '../StepNav'
import { useWorkflow } from '../workflowState'

/** 步骤 4：调用 checker 检验 flowCSV（未通过也返回 HTTP 200，看 passed）。 */
export function StepCheckFlow() {
  const { flowName, setFlowName, checks, recordCheck, sessionFlows, flowSelectOptions } = useWorkflow()
  const viewer = useTextViewer()
  const check = useAsyncAction(checkFlow)
  const [checkingName, setCheckingName] = useState<string | null>(null)

  const current = flowName ? checks[flowName] : undefined

  async function handleCheck(name: string) {
    setFlowName(name)
    setCheckingName(name)
    const result: CheckResult | undefined = await check.run(name)
    setCheckingName(null)
    if (result) recordCheck(result)
  }

  return (
    <div className="step">
      <StepHeader stepId="check-flow" />

      <Card
        title="检查当前流文件"
        description="对本次运行的每个 op CSV 调用 cclflows-check；多 op 时全部通过才算通过。"
      >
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
            <span className="field__hint">默认选中本次流程生成的流文件</span>
          </label>
        </div>

        <div className="form__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void handleCheck(flowName)}
            disabled={!flowName || check.pending}
          >
            {check.pending ? <Spinner /> : null}
            {check.pending ? '检查中…' : '开始检查'}
          </button>
        </div>

        <ErrorPanel error={check.error} />
        {current ? <CheckResultView result={current} /> : null}
        {!current && !check.pending && !check.error ? (
          <p className="text text--muted">尚未检查该流文件。</p>
        ) : null}
      </Card>

      <Card
        title={`本次流程生成的 flowCSV（${sessionFlows.length}）`}
        description="仅显示本次流程生成的流文件；历史流可在顶部“flowCSV”查看。"
      >
        <FlowTable
          flows={sessionFlows}
          selectedName={flowName}
          checks={checks}
          checkingName={checkingName}
          onSelect={setFlowName}
          onView={(name) => {
            void viewer.open(`flowCSV：${name}`, () => getFlowContent(name))
          }}
          onCheck={(name) => void handleCheck(name)}
        />
      </Card>

      <StepNav current="check-flow" />

      <ContentModal {...viewer.state} onClose={viewer.close} />
    </div>
  )
}
