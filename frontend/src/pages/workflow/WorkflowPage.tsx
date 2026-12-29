import { useEffect } from 'react'
import { useNavigate, useParams } from 'react-router'
import { FlowStepper } from './FlowStepper'
import { StepDownloadFlow } from './steps/StepDownloadFlow'
import { StepCheckFlow } from './steps/StepCheckFlow'
import { StepGenerateFlow } from './steps/StepGenerateFlow'
import { StepUploadAlgorithm } from './steps/StepUploadAlgorithm'
import { StepUploadInput } from './steps/StepUploadInput'
import { STEPS, isStepId } from './steps'
import type { StepId } from './steps'
import { WorkflowProvider } from './workflowState'

function renderStep(stepId: StepId) {
  switch (stepId) {
    case 'upload-algorithm':
      return <StepUploadAlgorithm />
    case 'upload-input':
      return <StepUploadInput />
    case 'generate-flow':
      return <StepGenerateFlow />
    case 'check-flow':
      return <StepCheckFlow />
    case 'download-flow':
      return <StepDownloadFlow />
  }
}

/**
 * 主线流程页：左侧当前步骤内容，右侧固定的 5 步流程条。
 * 路由为 `/workflow/:step`，步骤切换不会卸载 WorkflowProvider，选择与进度得以保留。
 */
export default function WorkflowPage() {
  const params = useParams()
  const navigate = useNavigate()
  const stepId: StepId = isStepId(params.step) ? params.step : STEPS[0].id

  useEffect(() => {
    if (params.step !== stepId) {
      navigate(`/workflow/${stepId}`, { replace: true })
    }
  }, [params.step, stepId, navigate])

  return (
    <WorkflowProvider>
      <div className="workflow">
        <div className="workflow__main">{renderStep(stepId)}</div>
        <aside className="workflow__rail">
          <FlowStepper current={stepId} />
        </aside>
      </div>
    </WorkflowProvider>
  )
}
