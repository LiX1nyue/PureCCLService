interface LoadingBlockProps {
  label?: string
}

export function Spinner() {
  return <span className="spinner" aria-hidden="true" />
}

export function LoadingBlock({ label = '加载中…' }: LoadingBlockProps) {
  return (
    <div className="loading-block" role="status">
      <Spinner />
      <span>{label}</span>
    </div>
  )
}
