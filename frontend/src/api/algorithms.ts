import { encodeSegment } from './base'
import { downloadUrl, requestJson, requestText } from './client'
import type { AlgorithmSummary, AlgorithmUploadResult, RunRequest, RunResult } from './types'

export function listAlgorithms(): Promise<AlgorithmSummary[]> {
  return requestJson<AlgorithmSummary[]>('/api/algorithms')
}

export interface UploadAlgorithmInput {
  name: string
  version: string
  /** 上传 .cpp 文件，与 source 二选一。 */
  file?: File
  /** 直接提交完整 C++ 源码文本，与 file 二选一。 */
  source?: string
}

export function uploadAlgorithm({
  name,
  version,
  file,
  source,
}: UploadAlgorithmInput): Promise<AlgorithmUploadResult> {
  const form = new FormData()
  form.append('name', name)
  form.append('version', version)
  if (file) {
    form.append('file', file)
  } else if (source !== undefined) {
    form.append('source', source)
  }
  return requestJson<AlgorithmUploadResult>('/api/algorithms', { method: 'POST', body: form })
}

export function getAlgorithmSource(name: string, version: string): Promise<string> {
  return requestText(
    `/api/algorithms/${encodeSegment(name)}/versions/${encodeSegment(version)}/source`,
  )
}

export function algorithmSourceDownloadUrl(name: string, version: string): string {
  return downloadUrl(
    `/api/algorithms/${encodeSegment(name)}/versions/${encodeSegment(version)}/source/download`,
  )
}

export function runAlgorithm(
  name: string,
  version: string,
  payload: RunRequest,
): Promise<RunResult> {
  return requestJson<RunResult>(
    `/api/algorithms/${encodeSegment(name)}/versions/${encodeSegment(version)}/run`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    },
  )
}
