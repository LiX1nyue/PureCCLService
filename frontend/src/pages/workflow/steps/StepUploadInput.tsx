import { useState } from 'react'
import { useNavigate } from 'react-router'
import { getInputContent } from '../../../api/inputs'
import type { InputFile } from '../../../api/types'
import { Card } from '../../../components/Card'
import { CodeBlock } from '../../../components/CodeBlock'
import { ContentModal } from '../../../components/ContentModal'
import { InputUploadForm } from '../../../components/forms/InputUploadForm'
import { InputTable } from '../../../components/tables/InputTable'
import { useServiceData } from '../../../context/ServiceDataContext'
import { useTextViewer } from '../../../hooks/useTextViewer'
import { formatDateTime } from '../../../utils/format'
import { INPUT_TEMPLATE_TEXT, downloadInputTemplate } from '../../../utils/inputTemplate'
import { StepHeader, StepNav } from '../StepNav'
import { useWorkflow } from '../workflowState'

/** 步骤 2：上传 input.json。 */
export function StepUploadInput() {
  const { inputs, refresh } = useServiceData()
  const { inputName, setInputName, markStepDone } = useWorkflow()
  const navigate = useNavigate()
  const viewer = useTextViewer()
  const [uploaded, setUploaded] = useState<InputFile | null>(null)

  async function handleUploaded(result: InputFile) {
    setUploaded(result)
    setInputName(result.name)
    markStepDone('upload-input')
    await refresh()
  }

  function handleUse(name: string) {
    setInputName(name)
    markStepDone('upload-input')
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

      <Card title={`已上传 input.json（${inputs.length}）`} description="可查看内容、下载，或直接用于运行。">
        <InputTable
          inputs={inputs}
          selectedName={inputName}
          onView={(name) => {
            void viewer.open(`input.json：${name}`, () => getInputContent(name))
          }}
          onUse={handleUse}
        />
      </Card>

      <Card title="input.json 结构要求" description="运行时会按下列结构校验，缺失或类型不符会返回 400。">
        <ul className="spec-list">
          <li>
            <code>cluster</code>：对象，含 <code>name</code>、<code>spd_num</code>、<code>ocsd_num</code>、
            <code>pod_num</code>、<code>server_num</code> 与非空 <code>server_list</code>。
          </li>
          <li>
            <code>cluster.server_list[*]</code>：含 <code>spd_id</code>、<code>ocsd_id</code>、
            <code>pod_id</code>、非空 <code>serId</code> 与非空 <code>rankIds</code>（所有 server 的 rank 不能重复）。
          </li>
          <li>
            <code>ops</code>：非空数组，每项含 <code>op</code>、<code>data_size</code>、
            <code>data_type</code>、<code>reduce_op</code>、非空 <code>rankIds</code>（必须是 cluster 中存在的 rank）。
          </li>
          <li>
            支持算子：<code>allreduce</code>、<code>reducescatter</code> / <code>reduce_scatter</code>、
            <code>allgather</code> / <code>all_gather</code>。
          </li>
        </ul>
        <details className="details">
          <summary>查看最小合法示例（2-rank AllReduce）</summary>
          <CodeBlock maxHeight={320}>{INPUT_TEMPLATE_TEXT}</CodeBlock>
        </details>
      </Card>

      <StepNav current="upload-input" />

      <ContentModal {...viewer.state} onClose={viewer.close} />
    </div>
  )
}
