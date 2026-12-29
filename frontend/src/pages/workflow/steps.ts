/** 主线流程的 5 个步骤定义（右侧流程条与步骤页共用）。 */
export const STEPS = [
  {
    id: 'upload-algorithm',
    index: 1,
    title: '上传算法',
    summary: '上传 .cpp 源码并同步编译',
    detail: '填写算法名与版本号，选择单文件 C++ 算法。后端同步编译成功后才会保存该版本。',
  },
  {
    id: 'upload-input',
    index: 2,
    title: '上传 input.json',
    summary: '准备集群拓扑与算子输入',
    detail: '上传描述集群拓扑（cluster）和算子列表（ops）的 JSON 文件，可选自定义名称。',
  },
  {
    id: 'generate-flow',
    index: 3,
    title: '生成 flowCSV',
    summary: '运行算法，产出流矩阵',
    detail: '选择一个算法版本和一个 input.json 运行，生成每个 op 一份的 flowCSV。',
  },
  {
    id: 'check-flow',
    index: 4,
    title: '检验 flowCSV',
    summary: '调用 checker 校验语义',
    detail: '对本次运行的每个 op CSV 调用 cclflows-check，全部通过才算通过。',
  },
  {
    id: 'download-flow',
    index: 5,
    title: '下载 flowCSV',
    summary: '导出 CSV 或多 op ZIP',
    detail: '单 op 运行下载得到 .csv，多 op 运行下载得到包含全部 op CSV 的 .zip。',
  },
] as const

export type StepId = (typeof STEPS)[number]['id']

export function isStepId(value: string | undefined): value is StepId {
  return STEPS.some((step) => step.id === value)
}

export function stepById(id: StepId) {
  const step = STEPS.find((item) => item.id === id)
  if (!step) throw new Error(`未知步骤：${id}`)
  return step
}

export const NEXT_STEP: Record<StepId, StepId | null> = {
  'upload-algorithm': 'upload-input',
  'upload-input': 'generate-flow',
  'generate-flow': 'check-flow',
  'check-flow': 'download-flow',
  'download-flow': null,
}

export const PREV_STEP: Record<StepId, StepId | null> = {
  'upload-algorithm': null,
  'upload-input': 'upload-algorithm',
  'generate-flow': 'upload-input',
  'check-flow': 'generate-flow',
  'download-flow': 'check-flow',
}
