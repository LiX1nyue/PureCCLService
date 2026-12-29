import { encodeSegment } from './base'
import { downloadUrl, requestJson, requestText } from './client'
import type { AlgorithmSummary, AlgorithmUploadResult, RunRequest, RunResult } from './types'

export function listAlgorithms(): Promise<AlgorithmSummary[]> {
  return requestJson<AlgorithmSummary[]>('/api/algorithms')
}

export interface UploadAlgorithmInput {
  name: string
  version: string
  file: File
}

export function uploadAlgorithm({
  name,
  version,
  file,
}: UploadAlgorithmInput): Promise<AlgorithmUploadResult> {
  const form = new FormData()
  form.append('name', name)
  form.append('version', version)
  form.append('file', file)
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
