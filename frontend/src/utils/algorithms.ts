import type { AlgorithmSummary } from '../api/types'

export interface AlgorithmOption {
  name: string
  label: string
}

export function toAlgorithmOptions(list: AlgorithmSummary[]): AlgorithmOption[] {
  return list.map((algorithm) => ({
    name: algorithm.name,
    label: algorithm.name,
  }))
}
