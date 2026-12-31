import { useCallback, useState } from 'react'
import { useNavigate } from 'react-router'
import { getAlgorithmSource } from '../../../api/algorithms'
import type { AlgorithmUploadResult } from '../../../api/types'
import { Card } from '../../../components/Card'
import { ContentModal } from '../../../components/ContentModal'
import { ErrorPanel } from '../../../components/ErrorPanel'
import { AlgorithmUploadForm } from '../../../components/forms/AlgorithmUploadForm'
import { AlgorithmTable } from '../../../components/tables/AlgorithmTable'
import { useServiceData } from '../../../context/ServiceDataContext'
import { useTextViewer } from '../../../hooks/useTextViewer'
import { formatDateTime } from '../../../utils/format'
import { StepHeader, StepNav } from '../StepNav'
import { useWorkflow } from '../workflowState'

/** 本次上传的结果：成功（绿色框）或失败/错误（红色框）。 */
type UploadStatus =
  | { kind: 'success'; result: AlgorithmUploadResult }
  | { kind: 'error'; error: unknown }

/** 步骤 1：上传算法。 */
export function StepUploadAlgorithm() {
  const { refresh } = useServiceData()
  const { sessionAlgorithms, recordAlgorithmUpload } = useWorkflow()
  const navigate = useNavigate()
  const viewer = useTextViewer()
  const [status, setStatus] = useState<UploadStatus | null>(null)

  const handleStarted = useCallback(() => setStatus(null), [])
  const handleFailed = useCallback((error: unknown) => setStatus({ kind: 'error', error }), [])

  async function handleUploaded(result: AlgorithmUploadResult) {
    setStatus({ kind: 'success', result })
    recordAlgorithmUpload(result.name, result.version)
    await refresh()
  }

  function handleUse(name: string, version: string) {
    recordAlgorithmUpload(name, version)
    navigate('/workflow/generate-flow')
  }

  return (
    <div className="step">
      <StepHeader stepId="upload-algorithm" />

      <Card title="上传 C++ 算法源码" description="支持上传 .cpp 文件或直接粘贴完整源码；后端同步编译，编译失败不会覆盖已有版本。">
        <AlgorithmUploadForm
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
            算法 <code>{status.result.name}</code> / 版本 <code>{status.result.version}</code> 已保存，更新时间{' '}
            {formatDateTime(status.result.updated_at)}。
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
        title={`本次流程已上传算法（${sessionAlgorithms.length}）`}
        description="仅显示本次流程上传的算法；历史算法可在顶部“算法库”查看。"
      >
        <AlgorithmTable
          algorithms={sessionAlgorithms}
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
