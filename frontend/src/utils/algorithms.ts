import type { AlgorithmSummary } from '../api/types'
import { algorithmKeyOf } from './names'

export interface AlgorithmOption {
  key: string
  name: string
  version: string
  label: string
}

export function toAlgorithmOptions(list: AlgorithmSummary[]): AlgorithmOption[] {
  return list.flatMap((algorithm) =>
    algorithm.versions.map((version) => ({
      key: algorithmKeyOf(algorithm.name, version),
      name: algorithm.name,
      version,
      label: `${algorithm.name} / ${version}`,
    })),
  )
}
