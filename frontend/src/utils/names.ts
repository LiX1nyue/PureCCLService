/** 命名规则：`[A-Za-z0-9._-]+`，长度 ≤ 128，不能是 `.` 或 `..`。 */
const NAME_PATTERN = /^[A-Za-z0-9._-]+$/

export const MAX_NAME_LENGTH = 128
/** 后端默认上传大小限制（MAX_CONTENT_LENGTH）。 */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024

export function validateName(value: string, label: string): string | null {
  if (!value) return `${label}不能为空`
  if (value.length > MAX_NAME_LENGTH) return `${label}长度不能超过 ${MAX_NAME_LENGTH}`
  if (value === '.' || value === '..') return `${label}不能是 . 或 ..`
  if (!NAME_PATTERN.test(value)) return `${label}仅允许字母、数字、点、下划线和连字符`
  return null
}

/** 算法版本键：`name/version`（名称本身不含 `/`，可安全拆分）。 */
export function algorithmKeyOf(name: string, version: string): string {
  return `${name}/${version}`
}

export function parseAlgorithmKey(key: string): { name: string; version: string } | null {
  const index = key.lastIndexOf('/')
  if (index <= 0 || index === key.length - 1) return null
  return { name: key.slice(0, index), version: key.slice(index + 1) }
}

export function deriveInputName(fileName: string): string {
  return fileName.toLowerCase().endsWith('.json') ? fileName.slice(0, -5) : fileName
}
