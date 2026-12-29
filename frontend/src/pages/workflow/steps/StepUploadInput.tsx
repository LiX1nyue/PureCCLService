import { useState } from 'react'
import { useNavigate } from 'react-router'
import { getInputContent } from '../../../api/inputs'
import type { InputFile } from '../../../api/types'
import { Card } from '../../../components/Card'
import { ContentModal } from '../../../components/ContentModal'
import { InputUploadForm } from '../../../components/forms/InputUploadForm'
import { InputTable } from '../../../components/tables/InputTable'
import { useServiceData } from '../../../context/ServiceDataContext'
import { useTextViewer } from '../../../hooks/useTextViewer'
import { formatDateTime } from '../../../utils/format'
import { downloadInputTemplate } from '../../../utils/inputTemplate'
import { StepHeader, StepNav } from '../StepNav'
import { useWorkflow } from '../workflowState'

/** 步骤 2：上传 input.json。 */
export function StepUploadInput() {
  const { refresh } = useServiceData()
  const { inputName, sessionInputs, recordInputUpload } = useWorkflow()
  const navigate = useNavigate()
  const viewer = useTextViewer()
  const [uploaded, setUploaded] = useState<InputFile | null>(null)

  async function handleUploaded(result: InputFile) {
    setUploaded(result)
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
        <InputUploadForm onUploaded={handleUploaded} />
      </Card>

      {uploaded ? (
        <Card title="上传成功">
          <p className="text">
            <code>{uploaded.name}.json</code> 已保存，更新时间 {formatDateTime(uploaded.updated_at)}。
          </p>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => navigate('/workflow/generate-flow')}
            >
              下一步：生成 flowCSV
            </button>
          </div>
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
