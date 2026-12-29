import { useState } from 'react'
import { useNavigate } from 'react-router'
import { getAlgorithmSource } from '../../../api/algorithms'
import type { AlgorithmUploadResult } from '../../../api/types'
import { Card } from '../../../components/Card'
import { ContentModal } from '../../../components/ContentModal'
import { AlgorithmUploadForm } from '../../../components/forms/AlgorithmUploadForm'
import { AlgorithmTable } from '../../../components/tables/AlgorithmTable'
import { useServiceData } from '../../../context/ServiceDataContext'
import { useTextViewer } from '../../../hooks/useTextViewer'
import { formatDateTime } from '../../../utils/format'
import { algorithmKeyOf } from '../../../utils/names'
import { StepHeader, StepNav } from '../StepNav'
import { useWorkflow } from '../workflowState'

/** 步骤 1：上传算法。 */
export function StepUploadAlgorithm() {
  const { algorithms, refresh } = useServiceData()
  const { setAlgorithmKey, markStepDone } = useWorkflow()
  const navigate = useNavigate()
  const viewer = useTextViewer()
  const [uploaded, setUploaded] = useState<AlgorithmUploadResult | null>(null)

  async function handleUploaded(result: AlgorithmUploadResult) {
    setUploaded(result)
    markStepDone('upload-algorithm')
    setAlgorithmKey(algorithmKeyOf(result.name, result.version))
    await refresh()
  }

  function handleUse(name: string, version: string) {
    setAlgorithmKey(algorithmKeyOf(name, version))
    markStepDone('upload-algorithm')
    navigate('/workflow/generate-flow')
  }

  return (
    <div className="step">
      <StepHeader stepId="upload-algorithm" />

      <Card title="上传 C++ 算法源码" description="后端同步编译；编译失败不会覆盖已有版本。">
        <AlgorithmUploadForm onUploaded={handleUploaded} />
      </Card>

      {uploaded ? (
        <Card title="上传成功">
          <p className="text">
            算法 <code>{uploaded.name}</code> / 版本 <code>{uploaded.version}</code> 已保存，更新时间{' '}
            {formatDateTime(uploaded.updated_at)}。
          </p>
          <div className="btn-row">
            <button
              type="button"
              className="btn btn--primary"
              onClick={() => navigate('/workflow/upload-input')}
            >
              下一步：上传 input.json
            </button>
          </div>
        </Card>
      ) : null}

      <Card
        title={`已上传算法（${algorithms.length}）`}
        description="可查看或下载源码，也可以直接选一个版本进入运行步骤。"
      >
        <AlgorithmTable
          algorithms={algorithms}
          onViewSource={(name, version) => {
            void viewer.open(`算法源码：${name} / ${version}`, () => getAlgorithmSource(name, version))
          }}
          onUse={handleUse}
        />
      </Card>

      <StepNav current="upload-algorithm" />

      <ContentModal {...viewer.state} onClose={viewer.close} />
    </div>
  )
}
