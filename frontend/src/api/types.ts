/** 后端接口的数据结构（对应《接口文档.md》）。 */

export interface AlgorithmSummary {
  name: string
  versions: string[]
  updated_at: string
}

export interface AlgorithmUploadResult {
  name: string
  version: string
  updated_at: string
}

export interface InputFile {
  name: string
  size: number
  created_at: string
  updated_at: string
}

export interface FlowRecord {
  name: string
  algorithm: string
  version: string
  /** 使用旧方式 `params` 运行时为空字符串 */
  input_name: string
  created_at: string
  size: number
}

export interface RunRequest {
  input_name: string
  output_name?: string
  /** 开启 PureCCL 逻辑缓冲区（缓冲区大小默认等于各 op 的 data_size） */
  enable_buffer?: boolean
}

export interface RunResult {
  flow_file: string
  algorithm: string
  version: string
  input_name: string | null
  created_at: string
}

export interface CheckResult {
  flow_file: string
  passed: boolean
  check_info: string
}
