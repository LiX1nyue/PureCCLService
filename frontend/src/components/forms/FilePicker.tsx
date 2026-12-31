import type { ChangeEvent } from 'react'
import { cx } from '../../utils/format'

interface FilePickerProps {
  accept?: string
  onChange: (event: ChangeEvent<HTMLInputElement>) => void
  label?: string
  className?: string
}

/** 隐藏原生 file input，用按钮触发文件选择。通过父级 key 变化重置已选文件。 */
export function FilePicker({ accept, onChange, label = '选择文件', className }: FilePickerProps) {
  return (
    <label className={cx('file-picker btn', className ?? 'btn--primary')}>
      {label}
      <input className="file-picker__input" type="file" accept={accept} onChange={onChange} />
    </label>
  )
}
