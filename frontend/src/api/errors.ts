import { ApiError } from './client'

export interface ErrorSection {
  label: string
  kind: 'list' | 'text' | 'json'
  value: string | string[]
}

export interface ErrorDescription {
  title: string
  status?: number
  hint?: string
  sections: ErrorSection[]
}

const STATUS_HINTS: Record<number, string> = {
  0: '请确认后端已启动（仓库根目录执行 ./start.sh），并检查 API 地址配置。',
  400: '参数格式或 input.json 结构不合法，请按提示修正后重试。',
  404: '目标资源不存在，可能名称有误或已被删除。',
  409: '流文件名已存在，请更换 output_name 后重试。',
  413: '上传文件超过后端大小限制（默认 20MB）。',
  422: '算法编译或运行失败，请查看下方日志定位问题。',
  500: '服务端内部错误或 checker 执行异常，请查看后端日志。',
}

const KNOWN_DETAIL_KEYS = new Set(['errors', 'compile_log', 'log'])

/** 把后端错误整理成可展示的结构：标题 + 提示 + 日志/校验明细。 */
export function describeError(error: unknown): ErrorDescription {
  if (error instanceof ApiError) {
    const sections: ErrorSection[] = []
    const detail = error.detail

    const errors = detail.errors
    if (Array.isArray(errors) && errors.length > 0) {
      sections.push({ label: '校验错误', kind: 'list', value: errors.map((item) => String(item)) })
    }
    if (typeof detail.compile_log === 'string' && detail.compile_log.trim()) {
      sections.push({ label: '编译日志', kind: 'text', value: detail.compile_log })
    }
    if (typeof detail.log === 'string' && detail.log.trim()) {
      sections.push({ label: '运行日志', kind: 'text', value: detail.log })
    }

    const rest: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(detail)) {
      if (!KNOWN_DETAIL_KEYS.has(key)) rest[key] = value
    }
    if (Object.keys(rest).length > 0) {
      sections.push({ label: '详情', kind: 'json', value: JSON.stringify(rest, null, 2) })
    }

    let hint = STATUS_HINTS[error.status]
    if (error.status === 500 && error.message.includes('超时')) {
      hint = '检查/执行超时：大流文件检查耗时较长，可勾选“跳过内存冲突检查”后重试，或调大后端 FLOWCHECKER_TIMEOUT。'
    }

    return {
      title: error.message,
      status: error.status,
      hint,
      sections,
    }
  }

  if (error instanceof Error) {
    return { title: error.message || '发生未知错误', sections: [] }
  }
  return { title: String(error), sections: [] }
}
