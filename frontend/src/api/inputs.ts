import { encodeSegment } from './base'
import { downloadUrl, requestJson, requestText } from './client'
import type { InputFile } from './types'

export function listInputs(): Promise<InputFile[]> {
  return requestJson<InputFile[]>('/api/inputs')
}

export type UploadInputInput =
  | {
      /** 可选：不传时由后端从上传文件名推导 */
      name?: string
      file: File
      content?: never
    }
  | {
      /** 粘贴内容时必须填写名称 */
      name: string
      content: string
      file?: never
    }

export function uploadInput(input: UploadInputInput): Promise<InputFile> {
  const form = new FormData()
  if (input.name) form.append('name', input.name)
  if (input.file) form.append('file', input.file)
  else form.append('content', input.content)
  return requestJson<InputFile>('/api/inputs', { method: 'POST', body: form })
}

export function getInputContent(name: string): Promise<string> {
  return requestText(`/api/inputs/${encodeSegment(name)}`)
}

export function inputDownloadUrl(name: string): string {
  return downloadUrl(`/api/inputs/${encodeSegment(name)}/download`)
}
