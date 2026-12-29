import { useState } from 'react'
import { useNavigate } from 'react-router'
import { getInputContent } from '../api/inputs'
import type { InputFile } from '../api/types'
import { Card, PageHeader } from '../components/Card'
import { CodeBlock } from '../components/CodeBlock'
import { ContentModal } from '../components/ContentModal'
import { InputUploadForm } from '../components/forms/InputUploadForm'
import { InputTable } from '../components/tables/InputTable'
import { useServiceData } from '../context/ServiceDataContext'
import { useTextViewer } from '../hooks/useTextViewer'
import { formatDateTime } from '../utils/format'
import { INPUT_TEMPLATE_TEXT, downloadInputTemplate } from '../utils/inputTemplate'

/** input.json 管理：上传/覆盖、查看与下载。 */
export default function InputsPage() {
  const { inputs, refresh } = useServiceData()
  const navigate = useNavigate()
  const viewer = useTextViewer()
  const [uploaded, setUploaded] = useState<InputFile | null>(null)

  async function handleUploaded(result: InputFile) {
    setUploaded(result)
    await refresh()
  }

  return (
    <div className="page">
      <PageHeader
        title="input.json"
        description="管理描述集群拓扑与算子列表的输入文件。"
        actions={
          <button type="button" className="btn btn--ghost" onClick={downloadInputTemplate}>
            下载示例模板
          </button>
        }
      />

      <Card title="上传或更新 input.json" description="同名上传会覆盖更新，保留原创建时间。">
        <InputUploadForm onUploaded={handleUploaded} />
        {uploaded ? (
          <p className="text">
            最近上传：<code>{uploaded.name}.json</code>（{formatDateTime(uploaded.updated_at)}）
          </p>
        ) : null}
      </Card>

      <Card title={`input.json 列表（${inputs.length}）`}>
        <InputTable
          inputs={inputs}
          onView={(name) => {
            void viewer.open(`input.json：${name}`, () => getInputContent(name))
          }}
          onUse={(name) => navigate(`/workflow/generate-flow?input=${encodeURIComponent(name)}`)}
        />
      </Card>

      <Card title="最小合法示例（2-rank AllReduce）">
        <CodeBlock maxHeight={320}>{INPUT_TEMPLATE_TEXT}</CodeBlock>
      </Card>

      <ContentModal {...viewer.state} onClose={viewer.close} />
    </div>
  )
}
