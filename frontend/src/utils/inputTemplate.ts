/** 最小合法的 2-rank AllReduce 输入模板（对应《接口文档.md》第 7 节）。 */
export const INPUT_TEMPLATE = {
  job_name: 'demo',
  on_error: 'continue',
  cluster: {
    name: 'demo-2',
    spd_num: 1,
    ocsd_num: 1,
    pod_num: 2,
    server_num: 2,
    server_list: [
      { spd_id: 0, ocsd_id: 0, pod_id: 0, serId: [0], rankIds: [0] },
      { spd_id: 0, ocsd_id: 0, pod_id: 1, serId: [0], rankIds: [1] },
    ],
  },
  ops: [
    {
      op: 'allreduce',
      data_size: 8,
      data_type: 'int32',
      reduce_op: 'sum',
      rankIds: [0, 1],
    },
  ],
}

export const INPUT_TEMPLATE_TEXT = `${JSON.stringify(INPUT_TEMPLATE, null, 2)}\n`

/** 浏览器端生成并下载示例 input.json。 */
export function downloadInputTemplate(): void {
  const blob = new Blob([INPUT_TEMPLATE_TEXT], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = 'input_template.json'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 0)
}

/** 统计一次运行产生的 op CSV 数量：多 op 时查看接口会插入 `# ==== op_xxx.csv ====` 标记。 */
export function countOpFiles(content: string): number {
  const matches = content.match(/^# ==== .+ ====$/gm)
  return matches ? matches.length : 1
}
