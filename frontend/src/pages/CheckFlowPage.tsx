import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { checkFlow, getFlowContent } from '../api/flows'
import type { CheckResult } from '../api/types'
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
import { useTextViewer } from '../hooks/useTextViewer'

/**
 * 检验算法流：选择任意已生成的算法流（flowCSV）调用 cclflows-check 校验语义。
 * 检查未通过时后端仍返回 HTTP 200，以结果徽标为准。
 */
export default function CheckFlowPage() {
  const { flows } = useServiceData()
  const [searchParams] = useSearchParams()
  const viewer = useTextViewer()
  const check = useAsyncAction(checkFlow)
  const [selected, setSelected] = useState('')
  const [checks, setChecks] = useState<Record<string, CheckResult>>({})
  const [checkingName, setCheckingName] = useState<string | null>(null)
  const [skipMemConflict, setSkipMemConflict] = useState(false)
  const [enableBuffer, setEnableBuffer] = useState(false)

  // 默认选中：URL 参数 ?flow= 优先，其次保留当前选择，否则回退到第一个已有算法流
  useEffect(() => {
    const fromQuery = searchParams.get('flow')
    setSelected((current) => {
      if (current && flows.some((flow) => flow.name === current)) return current
      if (fromQuery && flows.some((flow) => flow.name === fromQuery)) return fromQuery
      return flows[0]?.name ?? ''
    })
  }, [flows, searchParams])

  async function handleCheck(name: string) {
    if (!name) return
    setSelected(name)
    setCheckingName(name)
    const result = await check.run(name, { skipMemConflict, enableBuffer })
    setCheckingName(null)
    if (result) setChecks((previous) => ({ ...previous, [result.flow_file]: result }))
  }

  const current = selected ? checks[selected] : undefined

  return (
    <div className="page">
      <PageHeader
        title="检验算法流"
        description="选择任意已生成的算法流（flowCSV），调用 cclflows-check 校验其语义是否正确。"
      />

      <Card
        title="检验当前算法流"
        description="对所选流文件的每个 op CSV 调用 cclflows-check；多 op 时全部通过才算通过。"
      >
        <div className="form__grid">
          <label className="field">
            <span className="field__label">算法流</span>
            <select
              className="field__input"
              value={selected}
              onChange={(event) => setSelected(event.target.value)}
              disabled={flows.length === 0}
            >
              {flows.length === 0 ? <option value="">暂无算法流，请先在“生成流矩阵”运行一次</option> : null}
              {flows.map((flow) => (
                <option key={flow.name} value={flow.name}>
                  {flow.name}
                </option>
              ))}
            </select>
            <span className="field__hint">可选择任意已生成的算法流（含历史记录）</span>
          </label>
        </div>

        <CheckOptionsToggle
          skipMemConflict={skipMemConflict}
          enableBuffer={enableBuffer}
          onChange={setSkipMemConflict}
          onEnableBufferChange={setEnableBuffer}
          disabled={check.pending}
        />

        <CheckingStatus active={check.pending} />

        <div className="form__actions">
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => void handleCheck(selected)}
            disabled={!selected || check.pending}
          >
            {check.pending ? <Spinner /> : null}
            {check.pending ? '检验中…' : '开始检验'}
          </button>
        </div>

        <ErrorPanel error={check.error} />
        {current ? <CheckResultView result={current} /> : null}
        {!current && !check.pending && !check.error ? (
          <p className="text text--muted">尚未检验该算法流。</p>
        ) : null}
      </Card>

      <Card
        title={`已有算法流（${flows.length}）`}
        description="也可以在列表中直接对任意算法流发起检验或查看内容。"
      >
        <FlowTable
          flows={flows}
          selectedName={selected}
          checks={checks}
          checkingName={checkingName}
          onSelect={setSelected}
          onView={(name) => {
            void viewer.open(`flowCSV：${name}`, () => getFlowContent(name))
          }}
          onCheck={(name) => void handleCheck(name)}
        />
      </Card>

      <ContentModal {...viewer.state} onClose={viewer.close} />
    </div>
  )
}
