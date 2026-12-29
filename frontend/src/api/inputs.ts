import { encodeSegment } from './base'
import { downloadUrl, requestJson, requestText } from './client'
import type { InputFile } from './types'

export function listInputs(): Promise<InputFile[]> {
  return requestJson<InputFile[]>('/api/inputs')
}

export interface UploadInputInput {
  /** 可选：不传时由后端从上传文件名推导 */
  name?: string
  file: File
}

export function uploadInput({ name, file }: UploadInputInput): Promise<InputFile> {
  const form = new FormData()
  if (name) form.append('name', name)
  form.append('file', file)
  return requestJson<InputFile>('/api/inputs', { method: 'POST', body: form })
}

export function getInputContent(name: string): Promise<string> {
  return requestText(`/api/inputs/${encodeSegment(name)}`)
}

export function inputDownloadUrl(name: string): string {
  return downloadUrl(`/api/inputs/${encodeSegment(name)}/download`)
}
