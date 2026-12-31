/** 命名规则：`[A-Za-z0-9._-]+`，长度 ≤ 128，不能是 `.` 或 `..`。 */
const NAME_PATTERN = /^[A-Za-z0-9._-]+$/
/** 算法名允许冒号、括号，以兼容 PureCCL 自动生成的名称。 */
const ALGORITHM_NAME_PATTERN = /^[A-Za-z0-9._():-]+$/

export const MAX_NAME_LENGTH = 128
/** 后端默认上传大小限制（MAX_CONTENT_LENGTH）。 */
export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024

export function validateName(value: string, label: string, maxLength = MAX_NAME_LENGTH): string | null {
  if (!value) return `${label}不能为空`
  if (value.length > maxLength) return `${label}长度不能超过 ${maxLength}`
  if (value === '.' || value === '..') return `${label}不能是 . 或 ..`
  if (!NAME_PATTERN.test(value)) return `${label}仅允许字母、数字、点、下划线和连字符`
  return null
}

export function validateAlgorithmName(value: string): string | null {
  if (!value) return '算法名不能为空'
  if (value === '.' || value === '..') return '算法名不能是 . 或 ..'
  if (!ALGORITHM_NAME_PATTERN.test(value)) {
    return '算法名仅允许字母、数字、点、下划线、连字符、冒号和括号'
  }
  return null
}

export function deriveInputName(fileName: string): string {
  return fileName.toLowerCase().endsWith('.json') ? fileName.slice(0, -5) : fileName
}
