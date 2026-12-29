import { API_BASE, apiUrl } from './base'

/** 后端返回的错误：统一 JSON `{code, message, detail}` 或网络层失败。 */
export class ApiError extends Error {
  /** HTTP 状态码；0 表示请求未到达后端（网络错误）。 */
  readonly status: number
  readonly detail: Record<string, unknown>

  constructor(message: string, status: number, detail: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.detail = detail
  }
}

interface Envelope<T> {
  code?: unknown
  message?: unknown
  detail?: unknown
  data?: T
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function readBody(response: Response): Promise<unknown> {
  const contentType = response.headers.get('content-type') ?? ''
  try {
    if (contentType.includes('json')) return await response.json()
    return await response.text()
  } catch {
    return null
  }
}

function toApiError(response: Response, body: unknown): ApiError {
  if (isRecord(body)) {
    const payload = body as Envelope<unknown>
    const message =
      typeof payload.message === 'string' && payload.message
        ? payload.message
        : `请求失败（HTTP ${response.status}）`
    return new ApiError(message, response.status, isRecord(payload.detail) ? payload.detail : {})
  }
  const text = typeof body === 'string' ? body.trim() : ''
  return new ApiError(text || `请求失败（HTTP ${response.status}）`, response.status)
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(apiUrl(path), init)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    throw new ApiError(`无法连接后端服务（${API_BASE}）：${reason}`, 0)
  }
}

/** 调用返回统一 JSON 的接口，成功时返回 `data` 字段。 */
export async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await request(path, init)
  const body = await readBody(response)
  if (!response.ok) throw toApiError(response, body)

  if (isRecord(body) && 'code' in body) {
    const envelope = body as Envelope<T>
    if (envelope.code !== 0) {
      throw new ApiError(
        typeof envelope.message === 'string' && envelope.message ? envelope.message : '请求失败',
        response.status,
        isRecord(envelope.detail) ? envelope.detail : {},
      )
    }
    return envelope.data as T
  }
  return body as T
}

/** 调用返回纯文本的接口（源码、input.json、flowCSV 内容）。 */
export async function requestText(path: string, init?: RequestInit): Promise<string> {
  const response = await request(path, init)
  const body = await readBody(response)
  if (!response.ok) throw toApiError(response, body)
  return typeof body === 'string' ? body : JSON.stringify(body, null, 2)
}

/** 下载类接口直接用链接访问（CORS 未暴露 Content-Disposition）。 */
export function downloadUrl(path: string): string {
  return apiUrl(path)
}
