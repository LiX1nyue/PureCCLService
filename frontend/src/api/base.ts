/**
 * 后端地址解析与 URL 拼接。
 *
 * 优先级：`?api=` 查询参数 > `VITE_API_BASE` 环境变量 > `http://127.0.0.1:5000`。
 */

const DEFAULT_API_BASE = 'http://127.0.0.1:5000'

function readEnvBase(): string {
  const env = import.meta.env as unknown as Record<string, string | undefined>
  return (env.VITE_API_BASE ?? '').trim()
}

function readQueryBase(): string {
  if (typeof window === 'undefined') return ''
  return (new URLSearchParams(window.location.search).get('api') ?? '').trim()
}

function normalize(base: string): string {
  return base.replace(/\/+$/, '')
}

export const API_BASE = normalize(readQueryBase() || readEnvBase() || DEFAULT_API_BASE)

export function apiUrl(path: string): string {
  return `${API_BASE}${path}`
}

/** 路径片段编码，避免名称里的特殊字符破坏 URL。 */
export function encodeSegment(value: string): string {
  return encodeURIComponent(value)
}
