interface CheckOptionsToggleProps {
  skipMemConflict: boolean
  enableBuffer: boolean
  onChange: (value: boolean) => void
  onEnableBufferChange: (value: boolean) => void
  disabled?: boolean
}

/** 检查选项：可跳过并发内存冲突检查以加快速度，或开启逻辑缓冲区模式。 */
export function CheckOptionsToggle({
  skipMemConflict,
  enableBuffer,
  onChange,
  onEnableBufferChange,
  disabled,
}: CheckOptionsToggleProps) {
  return (
    <div className="checkbox-row">
      <label className="checkbox" title="跳过 cclflows-check 的并发内存冲突检查（--no-check-mem-conflict）">
        <input
          type="checkbox"
          checked={skipMemConflict}
          onChange={(event) => onChange(event.target.checked)}
          disabled={disabled}
        />
        <span>跳过内存冲突检查（大流文件检查更快）</span>
      </label>
      <label className="checkbox" title="开启 cclflows-check 的逻辑缓冲区（--enable-buffer，缓冲区大小等于 data_size）">
        <input
          type="checkbox"
          checked={enableBuffer}
          onChange={(event) => onEnableBufferChange(event.target.checked)}
          disabled={disabled}
        />
        <span>带缓冲区检查（缓冲区大小为 data_size）</span>
      </label>
    </div>
  )
}
