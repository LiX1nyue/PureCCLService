import { useState } from 'react'
import { useNavigate } from 'react-router'
import { getAlgorithmSource } from '../api/algorithms'
import type { AlgorithmUploadResult } from '../api/types'
import { Card, PageHeader } from '../components/Card'
import { ContentModal } from '../components/ContentModal'
import { AlgorithmUploadForm } from '../components/forms/AlgorithmUploadForm'
import { AlgorithmTable } from '../components/tables/AlgorithmTable'
import { useServiceData } from '../context/ServiceDataContext'
import { useTextViewer } from '../hooks/useTextViewer'
import { formatDateTime } from '../utils/format'

/** 算法库：上传/覆盖算法版本，查看与下载源码。 */
export default function AlgorithmsPage() {
  const { algorithms, refresh } = useServiceData()
  const navigate = useNavigate()
  const viewer = useTextViewer()
  const [uploaded, setUploaded] = useState<AlgorithmUploadResult | null>(null)

  async function handleUploaded(result: AlgorithmUploadResult) {
    setUploaded(result)
    await refresh()
  }

  return (
    <div className="page">
      <PageHeader
        title="算法库"
        description="管理已上传的 PureCCL 单文件 C++ 算法及其版本。"
        actions={
          <button
            type="button"
            className="btn btn--primary"
            onClick={() => navigate('/workflow/upload-algorithm')}
          >
            前往主线流程
          </button>
        }
      />

      <Card title="上传或更新算法" description="支持上传 .cpp 文件或粘贴源码；相同 (name, version) 会覆盖逻辑版本，编译失败不覆盖旧版本。">
        <AlgorithmUploadForm onUploaded={handleUploaded} />
        {uploaded ? (
          <p className="text">
            最近上传：<code>{uploaded.name}</code> / <code>{uploaded.version}</code>（
            {formatDateTime(uploaded.updated_at)}）
          </p>
        ) : null}
      </Card>

      <Card title={`算法列表（${algorithms.length}）`}>
        <AlgorithmTable
          algorithms={algorithms}
          onViewSource={(name, version) => {
            void viewer.open(`算法源码：${name} / ${version}`, () => getAlgorithmSource(name, version))
          }}
          onUse={(name, version) =>
            navigate(
              `/workflow/generate-flow?algorithm=${encodeURIComponent(name)}&version=${encodeURIComponent(version)}`,
            )
          }
        />
      </Card>

      <ContentModal {...viewer.state} onClose={viewer.close} />
    </div>
  )
}
