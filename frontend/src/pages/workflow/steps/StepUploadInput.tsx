import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router'
import { getInputContent } from '../../../api/inputs'
import type { InputFile } from '../../../api/types'
import { Card } from '../../../components/Card'
import { ContentModal } from '../../../components/ContentModal'
import { ErrorPanel } from '../../../components/ErrorPanel'
import { InputUploadForm } from '../../../components/forms/InputUploadForm'
import { InputTable } from '../../../components/tables/InputTable'
import { useServiceData } from '../../../context/ServiceDataContext'
import { useTextViewer } from '../../../hooks/useTextViewer'
import { formatDateTime } from '../../../utils/format'
import { downloadInputTemplate } from '../../../utils/inputTemplate'
import { StepHeader, StepNav } from '../StepNav'
import { useWorkflow } from '../workflowState'

/** 本次上传的结果：成功（绿色标题）或失败/错误（红色标题）。 */
type UploadStatus = { kind: 'success'; result: InputFile } | { kind: 'error'; error: unknown }

/** 步骤 2：上传 input.json。 */
export function StepUploadInput() {
  const { refresh } = useServiceData()
  const { inputName, sessionInputs, recordInputUpload } = useWorkflow()
  const navigate = useNavigate()
  const viewer = useTextViewer()
  const [status, setStatus] = useState<UploadStatus | null>(null)

  const handleStarted = useCallback(() => setStatus(null), [])
  const handleFailed = useCallback((error: unknown) => setStatus({ kind: 'error', error }), [])

  async function handleUploaded(result: InputFile) {
    setStatus({ kind: 'success', result })
    recordInputUpload(result.name)
    await refresh()
  }

  function handleUse(name: string) {
    recordInputUpload(name)
    navigate('/workflow/generate-flow')
  }

  return (
    <div className="step">
      <StepHeader stepId="upload-input" />

      <Card
        title="上传 input.json"
        description="上传时只校验合法 JSON 对象；完整 PureCCL 输入结构在运行步骤校验。"
        actions={
          <button type="button" className="btn btn--ghost" onClick={downloadInputTemplate}>
            下载示例模板
          </button>
        }
      >
        <InputUploadForm
          onUploaded={handleUploaded}
          onStarted={handleStarted}
          onFailed={handleFailed}
        />
      </Card>

      {status?.kind === 'success' ? (
        <Card
          title={
            <span className="result-title result-title--success">
              上传成功 <span aria-hidden="true">✓</span>
            </span>
          }
        >
          <p className="text">
            <code>{status.result.name}.json</code> 已保存，更新时间 {formatDateTime(status.result.updated_at)}。
          </p>
        </Card>
      ) : null}

      {status?.kind === 'error' ? (
        <Card
          title={
            <span className="result-title result-title--danger">
              上传失败 <span aria-hidden="true">✕</span>
            </span>
          }
        >
          <ErrorPanel error={status.error} />
        </Card>
      ) : null}

      <Card
        title={`本次流程已上传 input.json（${sessionInputs.length}）`}
        description="仅显示本次流程上传的 input.json；历史文件可在顶部“input.json”查看。"
      >
        <InputTable
          inputs={sessionInputs}
          selectedName={inputName}
          onView={(name) => {
            void viewer.open(`input.json：${name}`, () => getInputContent(name))
          }}
          onUse={handleUse}
        />
      </Card>

      <StepNav current="upload-input" />

      <ContentModal {...viewer.state} onClose={viewer.close} />
    </div>
  )
}
