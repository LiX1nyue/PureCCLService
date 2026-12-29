import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { uploadInput } from '../../api/inputs'
import type { InputFile } from '../../api/types'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { formatBytes } from '../../utils/format'
import { MAX_UPLOAD_BYTES, deriveInputName, validateName } from '../../utils/names'
import { ErrorPanel } from '../ErrorPanel'
import { Spinner } from '../Loading'

interface InputUploadFormProps {
  onUploaded?: (result: InputFile) => void | Promise<void>
}

/** 上传前做一次轻量预检（扩展名 + JSON 对象），完整 PureCCL 结构由后端在运行时校验。 */
async function precheckJson(file: File): Promise<string | null> {
  let text: string
  try {
    text = await file.text()
  } catch {
    return '无法读取文件内容'
  }
  if (!text.trim()) return 'input.json 文件内容为空'
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch (error) {
    return `input.json 不是合法的 JSON：${error instanceof Error ? error.message : String(error)}`
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return 'input.json 顶层必须是 JSON 对象'
  }
  return null
}

/** 步骤 2 表单：.json 文件 + 可选名称。 */
export function InputUploadForm({ onUploaded }: InputUploadFormProps) {
  const [name, setName] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const [localError, setLocalError] = useState<string | null>(null)
  const upload = useAsyncAction(uploadInput)

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setLocalError(null)

    if (!file) {
      setLocalError('请选择 .json 文件')
      return
    }
    if (!file.name.toLowerCase().endsWith('.json')) {
      setLocalError('仅支持上传 .json 文件')
      return
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setLocalError(`文件大小 ${formatBytes(file.size)} 超过上限 ${formatBytes(MAX_UPLOAD_BYTES)}`)
      return
    }
    const trimmedName = name.trim()
    if (trimmedName) {
      const nameError = validateName(trimmedName, 'input 名称')
      if (nameError) {
        setLocalError(nameError)
        return
      }
    }
    const jsonError = await precheckJson(file)
    if (jsonError) {
      setLocalError(jsonError)
      return
    }

    const result = await upload.run({ name: trimmedName || undefined, file })
    if (result) {
      setFile(null)
      setFileKey((key) => key + 1)
      await onUploaded?.(result)
    }
  }

  const derivedName = file ? deriveInputName(file.name) : ''

  return (
    <form className="form" onSubmit={(event) => void handleSubmit(event)}>
      <div className="form__grid">
        <label className="field">
          <span className="field__label">名称（可选）</span>
          <input
            className="field__input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="不填则取文件名去掉 .json"
            autoComplete="off"
          />
          <span className="field__hint">
            {file && !name.trim()
              ? `将使用：${derivedName}`
              : '同名上传会覆盖更新，保留原创建时间'}
          </span>
        </label>

        <label className="field">
          <span className="field__label">input.json 文件</span>
          <input key={fileKey} type="file" accept=".json,application/json" onChange={handleFileChange} />
          <span className="field__hint">
            {file
              ? `已选择：${file.name}（${formatBytes(file.size)}）`
              : 'UTF-8 文本，顶层必须是 JSON 对象'}
          </span>
        </label>
      </div>

      {localError ? (
        <div className="alert alert--error" role="alert">
          <div className="alert__head">
            <span className="alert__title">{localError}</span>
          </div>
        </div>
      ) : null}
      <ErrorPanel error={upload.error} />

      <div className="form__actions">
        <button type="submit" className="btn btn--primary" disabled={upload.pending}>
          {upload.pending ? <Spinner /> : null}
          {upload.pending ? '上传中…' : '上传 input.json'}
        </button>
      </div>
    </form>
  )
}
