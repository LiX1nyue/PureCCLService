import { useNavigate } from 'react-router'
import { cx } from '../../utils/format'
import { STEPS } from './steps'
import type { StepId } from './steps'
import { useWorkflow } from './workflowState'

/** 主线流程右侧的 5 步流程条：标识当前步骤、已完成步骤与待完成步骤。 */
export function FlowStepper({ current }: { current: StepId }) {
  const navigate = useNavigate()
  const { completion, resetWorkflow } = useWorkflow()
  const doneCount = STEPS.filter((step) => completion[step.id]).length

  function handleReset() {
    resetWorkflow()
    navigate('/workflow/upload-algorithm')
  }

  return (
    <nav className="stepper" aria-label="主线流程步骤">
      <div className="stepper__head">
        <span className="stepper__title">主线流程</span>
        <span className="stepper__progress">
          已完成 {doneCount} / {STEPS.length}
        </span>
      </div>

      <div
        className="stepper__bar"
        role="progressbar"
        aria-valuenow={doneCount}
        aria-valuemin={0}
        aria-valuemax={STEPS.length}
      >
        <span className="stepper__bar-fill" style={{ width: `${(doneCount / STEPS.length) * 100}%` }} />
      </div>

      <div className="stepper__actions">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={handleReset}
          title="仅清空流程进度与当前选择，不删除已上传的算法、input.json 和 flowCSV"
        >
          重置流程
        </button>
        <span className="stepper__reset-hint">只清空进度条，不删除已上传文件</span>
      </div>

      <ol className="stepper__list">
        {STEPS.map((step) => {
          const done = completion[step.id]
          const active = step.id === current
          const status = active
            ? done
              ? '当前步骤 · 已完成'
              : '进行中'
            : done
              ? '已完成'
              : '待完成'
          return (
            <li
              key={step.id}
              className={cx('stepper__item', active && 'is-active', done && 'is-done')}
            >
              <button
                type="button"
                className="stepper__button"
                onClick={() => navigate(`/workflow/${step.id}`)}
                aria-current={active ? 'step' : undefined}
              >
                <span className="stepper__badge" aria-hidden="true">
                  {done ? '✓' : step.index}
                </span>
                <span className="stepper__body">
                  <span className="stepper__label">
                    步骤 {step.index} · {step.title}
                  </span>
                  <span className="stepper__summary">{step.summary}</span>
                  <span className="stepper__status">{status}</span>
                </span>
              </button>
            </li>
          )
        })}
      </ol>

      <p className="stepper__hint">
        按 1 → 5 顺序完成即可跑通全流程；点击任意步骤可直接跳转。
      </p>
    </nav>
  )
}
