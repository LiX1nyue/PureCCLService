import { useState } from 'react'
import { useNavigate } from 'react-router'
import { checkFlow, getFlowContent } from '../api/flows'
import type { CheckResult } from '../api/types'
import { Card, PageHeader } from '../components/Card'
import { CheckOptionsToggle } from '../components/CheckOptionsToggle'
import { CheckingStatus } from '../components/CheckingStatus'
import { CheckResultView } from '../components/CheckResultView'
import { ContentModal } from '../components/ContentModal'
import { ErrorPanel } from '../components/ErrorPanel'
import { FlowTable } from '../components/tables/FlowTable'
import { useServiceData } from '../context/ServiceDataContext'
import { useAsyncAction } from '../hooks/useAsyncAction'
import { useTextViewer } from '../hooks/useTextViewer'

/** flowCSV 管理：查看、检查与下载已生成的流文件。 */
export default function FlowsPage() {
  const { flows } = useServiceData()
  const navigate = useNavigate()
  const viewer = useTextViewer()
  const check = useAsyncAction(checkFlow)
  const [checks, setChecks] = useState<Record<string, CheckResult>>({})
  const [selected, setSelected] = useState<string | null>(null)
  const [checkingName, setCheckingName] = useState<string | null>(null)
  const [skipMemConflict, setSkipMemConflict] = useState(false)
  const [enableBuffer, setEnableBuffer] = useState(false)

  async function handleCheck(name: string) {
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
        title="flowCSV"
        description="查看、检验并下载算法运行生成的流矩阵文件。"
        actions={
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => navigate('/workflow/generate-flow')}
          >
            去生成 flowCSV
          </button>
        }
      />

      <Card title={`流文件列表（${flows.length}）`} description="检查未通过时后端仍返回 HTTP 200，以结果徽标为准。">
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
          selectedName={selected ?? undefined}
          checks={checks}
          checkingName={checkingName}
          onView={(name) => {
            void viewer.open(`flowCSV：${name}`, () => getFlowContent(name))
          }}
          onCheck={(name) => void handleCheck(name)}
        />
      </Card>

      {check.error ? (
        <Card title="检查失败">
          <ErrorPanel error={check.error} />
        </Card>
      ) : null}

      {current ? (
        <Card title="检查结果">
          <CheckResultView result={current} />
        </Card>
      ) : null}

      <ContentModal {...viewer.state} onClose={viewer.close} />
    </div>
  )
}
