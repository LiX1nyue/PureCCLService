import { encodeSegment } from './base'
import { downloadUrl, requestJson, requestText } from './client'
import type { CheckResult, FlowRecord } from './types'

export function listFlows(): Promise<FlowRecord[]> {
  return requestJson<FlowRecord[]>('/api/flows')
}

export function getFlowContent(name: string): Promise<string> {
  return requestText(`/api/flows/${encodeSegment(name)}`)
}

/** 无论单 op 还是多 op，均返回 ZIP。 */
export function flowDownloadUrl(name: string): string {
  return downloadUrl(`/api/flows/${encodeSegment(name)}/download`)
}

export interface CheckOptions {
  /** 跳过 checker 的并发内存冲突检查（大流文件更快） */
  skipMemConflict?: boolean
  /** 开启 checker 的逻辑缓冲区模式（缓冲区大小默认等于各 op 的 data_size） */
  enableBuffer?: boolean
}

/** 检查未通过时后端仍返回 HTTP 200，通过 `passed` 判断结果。 */
export function checkFlow(name: string, options?: CheckOptions): Promise<CheckResult> {
  const params = new URLSearchParams()
  if (options?.skipMemConflict) params.set('no_mem_conflict', '1')
  if (options?.enableBuffer) params.set('enable_buffer', '1')
  const query = params.toString()
  return requestJson<CheckResult>(
    `/api/flows/${encodeSegment(name)}/check${query ? `?${query}` : ''}`,
  )
}
