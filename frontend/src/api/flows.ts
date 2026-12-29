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
}

/** 检查未通过时后端仍返回 HTTP 200，通过 `passed` 判断结果。 */
export function checkFlow(name: string, options?: CheckOptions): Promise<CheckResult> {
  const query = options?.skipMemConflict ? '?no_mem_conflict=1' : ''
  return requestJson<CheckResult>(`/api/flows/${encodeSegment(name)}/check${query}`)
}
