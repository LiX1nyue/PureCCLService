import { useEffect, useRef, useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { uploadAlgorithm } from '../../api/algorithms'
import type { AlgorithmUploadResult } from '../../api/types'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { useElapsed } from '../../hooks/useElapsed'
import { formatBytes, formatDuration } from '../../utils/format'
import { MAX_UPLOAD_BYTES, validateName } from '../../utils/names'
import { ErrorPanel } from '../ErrorPanel'
import { Spinner } from '../Loading'
import { FilePicker } from './FilePicker'

interface AlgorithmUploadFormProps {
  onUploaded?: (result: AlgorithmUploadResult) => void | Promise<void>
  /** 开始一次新的提交时回调（外部可据此清空上一次的结果提示） */
  onStarted?: () => void
  /** 校验失败或后端返回错误时回调；传入后由外部展示错误，表单内部不再重复渲染。 */
  onFailed?: (error: unknown) => void
}

/** 步骤 1 表单：算法名 + 版本号 + .cpp 文件或粘贴的源码文本，后端同步编译。 */
export function AlgorithmUploadForm({ onUploaded, onStarted, onFailed }: AlgorithmUploadFormProps) {
  const [name, setName] = useState('')
  const [version, setVersion] = useState('v1')
  const [mode, setMode] = useState<'file' | 'code'>('file')
  const [file, setFile] = useState<File | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const [source, setSource] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const upload = useAsyncAction(uploadAlgorithm)
  const elapsed = useElapsed(upload.pending)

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

  // 后端返回的错误（如编译失败）交给外部展示；用 ref 防止同一次错误重复上报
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
    const trimmedVersion = version.trim()
    const nameError = validateName(trimmedName, '算法名')
    if (nameError) {
      fail(nameError)
      return
    }
    const versionError = validateName(trimmedVersion, '版本号')
    if (versionError) {
      fail(versionError)
      return
    }
    if (mode === 'file') {
      if (!file) {
        fail('请选择 .cpp 源码文件')
        return
      }
      if (!file.name.toLowerCase().endsWith('.cpp')) {
        fail('仅支持上传 .cpp 文件')
        return
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        fail(`文件大小 ${formatBytes(file.size)} 超过上限 ${formatBytes(MAX_UPLOAD_BYTES)}`)
        return
      }

      const result = await upload.run({ name: trimmedName, version: trimmedVersion, file })
      if (result) {
        setFile(null)
        setFileKey((key) => key + 1)
        await onUploaded?.(result)
      }
      return
    }

    if (!source.trim()) {
      fail('请粘贴完整的 C++ 源码')
      return
    }
    if (new Blob([source]).size > MAX_UPLOAD_BYTES) {
      fail(`源码大小超过上限 ${formatBytes(MAX_UPLOAD_BYTES)}`)
      return
    }

    const result = await upload.run({ name: trimmedName, version: trimmedVersion, source })
    if (result) {
      setSource('')
      await onUploaded?.(result)
    }
  }

  function switchMode(next: 'file' | 'code') {
    setMode(next)
    setLocalError(null)
  }

  return (
    <form className="form" onSubmit={(event) => void handleSubmit(event)}>
      <div className="form__grid form__grid--algorithm">
        <label className="field">
          <span className="field__label">算法名</span>
          <input
            className="field__input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="例如 allreduce"
            autoComplete="off"
          />
          <span className="field__hint">仅允许字母、数字、点、下划线和连字符</span>
        </label>

        <label className="field">
          <span className="field__label">版本号</span>
          <input
            className="field__input"
            value={version}
            onChange={(event) => setVersion(event.target.value)}
            placeholder="v1"
            autoComplete="off"
          />
          <span className="field__hint">同名同版本重复上传会覆盖旧版本</span>
        </label>

        {mode === 'file' ? (
          <div className="field">
            <span className="field__label">C++ 源码（.cpp）</span>
            <div className="btn-row">
              <FilePicker key={fileKey} accept=".cpp" onChange={handleFileChange} label="选择 .cpp 文件" />
              <button type="button" className="btn btn--ghost" onClick={() => switchMode('code')}>
                粘贴代码
              </button>
            </div>
            <span className="field__hint">
              {file
                ? `已选择：${file.name}（${formatBytes(file.size)}）`
                : '单文件算法：继承 CCLBase，用 ExucuteDataTransfer 提交请求，末尾 PURECCL_REGISTER_ALGORITHM 注册'}
            </span>
          </div>
        ) : (
          <div className="field field--wide">
            <div className="field__head">
              <span className="field__label">C++ 源码</span>
              <FilePicker
                accept=".cpp"
                onChange={handleSwitchFileChange}
                label="改为上传文件"
                className="btn--ghost btn--sm"
              />
            </div>
            <textarea
              className="field__textarea"
              value={source}
              onChange={(event) => setSource(event.target.value)}
              placeholder="在此粘贴完整的 .cpp 算法源码…"
              spellCheck={false}
              autoComplete="off"
            />
            <span className="field__hint">
              粘贴完整单文件算法源码，后端按 .cpp 文件同步编译；当前 {formatBytes(new Blob([source]).size)}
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
          {upload.pending ? `编译中… 已用时 ${formatDuration(elapsed)}` : '编译算法文件'}
        </button>
        {upload.pending ? (
          <span className="form__note">后端同步编译，最长可能需要 300 秒，请勿重复提交。</span>
        ) : null}
      </div>
    </form>
  )
}
