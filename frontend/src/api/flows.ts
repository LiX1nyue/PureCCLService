import { encodeSegment } from './base'
import { downloadUrl, requestJson, requestText } from './client'
import type { CheckResult, FlowRecord } from './types'

export function listFlows(): Promise<FlowRecord[]> {
  return requestJson<FlowRecord[]>('/api/flows')
}

export function getFlowContent(name: string): Promise<string> {
  return requestText(`/api/flows/${encodeSegment(name)}`)
}

/** 单 op 返回 CSV，多 op 返回 ZIP。 */
export function flowDownloadUrl(name: string): string {
  return downloadUrl(`/api/flows/${encodeSegment(name)}/download`)
}

/** 检查未通过时后端仍返回 HTTP 200，通过 `passed` 判断结果。 */
export function checkFlow(name: string): Promise<CheckResult> {
  return requestJson<CheckResult>(`/api/flows/${encodeSegment(name)}/check`)
}
