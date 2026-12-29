import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <div className="page">
      <div className="empty">
        <p className="empty__title">页面不存在</p>
        <p className="empty__hint">请从主线流程开始。</p>
        <div className="empty__action">
          <Link className="btn btn--primary" to="/workflow/upload-algorithm">
            前往主线流程
          </Link>
        </div>
      </div>
    </div>
  )
}
