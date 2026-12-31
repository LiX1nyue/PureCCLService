import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { uploadInput } from '../../api/inputs'
import type { InputFile } from '../../api/types'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { formatBytes } from '../../utils/format'
import { MAX_UPLOAD_BYTES, deriveInputName, validateName } from '../../utils/names'
import { ErrorPanel } from '../ErrorPanel'
import { Spinner } from '../Loading'
import { FilePicker } from './FilePicker'

interface InputUploadFormProps {
  onUploaded?: (result: InputFile) => void | Promise<void>
  /** 开始一次新的提交时回调（外部可据此清空上一次的结果提示） */
  onStarted?: () => void
  /** 校验失败或后端返回错误时回调；传入后由外部展示错误，表单内部不再重复渲染。 */
  onFailed?: (error: unknown) => void
}

/** 上传前做一次轻量预检（扩展名 + JSON 对象），完整 PureCCL 结构由后端在运行时校验。 */
function precheckJsonText(text: string): string | null {
  if (!text.trim()) return 'input.json 内容为空'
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

async function precheckJson(file: File): Promise<string | null> {
  let text: string
  try {
    text = await file.text()
  } catch {
    return '无法读取文件内容'
  }
  return precheckJsonText(text)
}

/** 步骤 2 表单：.json 文件或粘贴内容 + 可选名称。 */
export function InputUploadForm({ onUploaded, onStarted, onFailed }: InputUploadFormProps) {
  const [name, setName] = useState('')
  const [mode, setMode] = useState<'file' | 'code'>('file')
  const [file, setFile] = useState<File | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const [content, setContent] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const upload = useAsyncAction(uploadInput)

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null)
  }

  /** 粘贴模式下点击“改为上传文件”：先弹出文件选择，真正选中文件后才切回文件模式。 */
  function handleSwitchFileChange(event: ChangeEvent<HTMLInputElement>) {
    const nextFile = event.target.files?.[0]
    if (!nextFile) return
    setFile(nextFile)
    switchMode('file')
  }

  /** 校验失败：外部传入 onFailed 时交给外部展示，否则在表单内展示。 */
  function fail(message: string) {
    if (onFailed) {
      onFailed(new Error(message))
      return
    }
    setLocalError(message)
  }

  // 后端返回的错误交给外部展示；用 ref 防止同一次错误重复上报
  const reportedError = useRef<unknown>(null)
  useEffect(() => {
    if (!upload.error || upload.error === reportedError.current) return
    reportedError.current = upload.error
    onFailed?.(upload.error)
  }, [upload.error, onFailed])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setLocalError(null)
    onStarted?.()

    const trimmedName = name.trim()
    if (trimmedName) {
      const nameError = validateName(trimmedName, 'input 名称')
      if (nameError) {
        fail(nameError)
        return
      }
    }

    if (mode === 'file') {
      if (!file) {
        fail('请选择 .json 文件')
        return
      }
      if (!file.name.toLowerCase().endsWith('.json')) {
        fail('仅支持上传 .json 文件')
        return
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        fail(`文件大小 ${formatBytes(file.size)} 超过上限 ${formatBytes(MAX_UPLOAD_BYTES)}`)
        return
      }
      const jsonError = await precheckJson(file)
      if (jsonError) {
        fail(jsonError)
        return
      }

      const result = await upload.run({ name: trimmedName || undefined, file })
      if (result) {
        setFile(null)
        setFileKey((key) => key + 1)
        await onUploaded?.(result)
      }
      return
    }

    if (!trimmedName) {
      fail('粘贴内容时必须填写 input 名称')
      return
    }
    if (!content.trim()) {
      fail('请粘贴 input.json 内容')
      return
    }
    if (new Blob([content]).size > MAX_UPLOAD_BYTES) {
      fail(`内容大小超过上限 ${formatBytes(MAX_UPLOAD_BYTES)}`)
      return
    }
    const jsonError = precheckJsonText(content)
    if (jsonError) {
      fail(jsonError)
      return
    }

    const result = await upload.run({ name: trimmedName, content })
    if (result) {
      setContent('')
      await onUploaded?.(result)
    }
  }

  function switchMode(next: 'file' | 'code') {
    setMode(next)
    setLocalError(null)
  }

  const derivedName = file ? deriveInputName(file.name) : ''

  return (
    <form className="form" onSubmit={(event) => void handleSubmit(event)}>
      <div className="form__grid">
        <label className="field">
          <span className="field__label">{mode === 'code' ? '名称（必填）' : '名称（可选）'}</span>
          <input
            className="field__input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder={mode === 'code' ? '粘贴上传时必须填写名称' : '不填则取文件名去掉 .json'}
            autoComplete="off"
            required={mode === 'code'}
            aria-required={mode === 'code'}
          />
          <span className="field__hint">
            {mode === 'file' && file && !name.trim()
              ? `将使用：${derivedName}`
              : mode === 'code' && !name.trim()
                ? '粘贴内容时必须填写名称'
                : '同名上传会覆盖更新，保留原创建时间'}
          </span>
        </label>

        {mode === 'file' ? (
          <div className="field">
            <span className="field__label">input.json 文件</span>
            <div className="btn-row">
              <FilePicker
                key={fileKey}
                accept=".json,application/json"
                onChange={handleFileChange}
                label="选择 .json 文件"
              />
              <button type="button" className="btn btn--ghost" onClick={() => switchMode('code')}>
                粘贴内容
              </button>
            </div>
            <span className="field__hint">
              {file
                ? `已选择：${file.name}（${formatBytes(file.size)}）`
                : 'UTF-8 文本，顶层必须是 JSON 对象'}
            </span>
          </div>
        ) : (
          <div className="field field--wide">
            <div className="field__head">
              <span className="field__label">input.json 内容</span>
              <FilePicker
                accept=".json,application/json"
                onChange={handleSwitchFileChange}
                label="改为上传文件"
                className="btn--ghost btn--sm"
              />
            </div>
            <textarea
              className="field__textarea"
              value={content}
              onChange={(event) => setContent(event.target.value)}
              placeholder="在此粘贴完整的 input.json 内容…"
              spellCheck={false}
              autoComplete="off"
            />
            <span className="field__hint">
              UTF-8 文本，顶层必须是 JSON 对象；当前 {formatBytes(new Blob([content]).size)}
            </span>
          </div>
        )}
      </div>

      {!onFailed && localError ? (
        <div className="alert alert--error" role="alert">
          <div className="alert__head">
            <span className="alert__title">{localError}</span>
          </div>
        </div>
      ) : null}
      {!onFailed ? <ErrorPanel error={upload.error} /> : null}

      <div className="form__actions">
        <button type="submit" className="btn btn--primary" disabled={upload.pending}>
          {upload.pending ? <Spinner /> : null}
          {upload.pending ? '上传中…' : '上传 input.json'}
        </button>
      </div>
    </form>
  )
}
