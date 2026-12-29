interface CheckOptionsToggleProps {
  skipMemConflict: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}

/** 检查选项：大流文件可跳过 checker 的并发内存冲突检查以加快速度。 */
export function CheckOptionsToggle({ skipMemConflict, onChange, disabled }: CheckOptionsToggleProps) {
  return (
    <label className="checkbox" title="跳过 cclflows-check 的并发内存冲突检查（--no-check-mem-conflict）">
      <input
        type="checkbox"
        checked={skipMemConflict}
        onChange={(event) => onChange(event.target.checked)}
        disabled={disabled}
      />
      <span>跳过内存冲突检查（大流文件检查更快）</span>
    </label>
  )
}
