import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { uploadAlgorithm } from '../../api/algorithms'
import type { AlgorithmUploadResult } from '../../api/types'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { formatBytes } from '../../utils/format'
import { MAX_UPLOAD_BYTES, validateName } from '../../utils/names'
import { ErrorPanel } from '../ErrorPanel'
import { Spinner } from '../Loading'

interface AlgorithmUploadFormProps {
  onUploaded?: (result: AlgorithmUploadResult) => void | Promise<void>
}

/** 步骤 1 表单：算法名 + 版本号 + .cpp 文件，后端同步编译。 */
export function AlgorithmUploadForm({ onUploaded }: AlgorithmUploadFormProps) {
  const [name, setName] = useState('')
  const [version, setVersion] = useState('v1')
  const [file, setFile] = useState<File | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const [localError, setLocalError] = useState<string | null>(null)
  const upload = useAsyncAction(uploadAlgorithm)

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null)
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setLocalError(null)

    const trimmedName = name.trim()
    const trimmedVersion = version.trim()
    const nameError = validateName(trimmedName, '算法名')
    if (nameError) {
      setLocalError(nameError)
      return
    }
    const versionError = validateName(trimmedVersion, '版本号')
    if (versionError) {
      setLocalError(versionError)
      return
    }
    if (!file) {
      setLocalError('请选择 .cpp 源码文件')
      return
    }
    if (!file.name.toLowerCase().endsWith('.cpp')) {
      setLocalError('仅支持上传 .cpp 文件')
      return
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setLocalError(`文件大小 ${formatBytes(file.size)} 超过上限 ${formatBytes(MAX_UPLOAD_BYTES)}`)
      return
    }

    const result = await upload.run({ name: trimmedName, version: trimmedVersion, file })
    if (result) {
      setFile(null)
      setFileKey((key) => key + 1)
      await onUploaded?.(result)
    }
  }

  return (
    <form className="form" onSubmit={(event) => void handleSubmit(event)}>
      <div className="form__grid">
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

        <label className="field field--wide">
          <span className="field__label">C++ 源码（.cpp）</span>
          <input key={fileKey} type="file" accept=".cpp" onChange={handleFileChange} />
          <span className="field__hint">
            {file
              ? `已选择：${file.name}（${formatBytes(file.size)}）`
              : '单文件算法：继承 CCLBase，用 ExucuteDataTransfer 提交请求，末尾 PURECCL_REGISTER_ALGORITHM 注册'}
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
          {upload.pending ? '编译中…' : '上传并编译'}
        </button>
        {upload.pending ? (
          <span className="form__note">后端同步编译，最长可能需要 300 秒，请勿重复提交。</span>
        ) : null}
      </div>
    </form>
  )
}
