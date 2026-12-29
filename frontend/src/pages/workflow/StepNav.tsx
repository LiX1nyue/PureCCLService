import { useNavigate } from 'react-router'
import { NEXT_STEP, PREV_STEP, STEPS, stepById } from './steps'
import type { StepId } from './steps'
import { useWorkflow } from './workflowState'

/** 步骤页顶部：步骤序号、标题与说明。 */
export function StepHeader({ stepId }: { stepId: StepId }) {
  const step = stepById(stepId)
  return (
    <header className="step-header">
      <span className="step-header__index">
        步骤 {step.index} / {STEPS.length}
      </span>
      <h1 className="step-header__title">{step.title}</h1>
      <p className="step-header__desc">{step.detail}</p>
    </header>
  )
}

/** 步骤页底部：上一步 / 下一步；最后一步提供“重置流程，再来一次”。 */
export function StepNav({ current }: { current: StepId }) {
  const navigate = useNavigate()
  const { resetWorkflow } = useWorkflow()
  const previous = PREV_STEP[current]
  const next = NEXT_STEP[current]

  function handleRestart() {
    resetWorkflow()
    navigate('/workflow/upload-algorithm')
  }

  return (
    <div className="step-nav">
      <button
        type="button"
        className="btn btn--ghost"
        disabled={!previous}
        onClick={() => previous && navigate(`/workflow/${previous}`)}
      >
        上一步
      </button>
      {next ? (
        <button type="button" className="btn btn--primary" onClick={() => navigate(`/workflow/${next}`)}>
          下一步：{stepById(next).title}
        </button>
      ) : (
        <div className="step-nav__end">
          <span className="step-nav__done">已是最后一步</span>
          <button
            type="button"
            className="btn btn--primary"
            onClick={handleRestart}
            title="清空流程进度与当前选择（不删除已上传文件），回到步骤 1 重新开始"
          >
            重置流程，再来一次
          </button>
        </div>
      )}
    </div>
  )
}
