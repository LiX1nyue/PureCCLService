import type { ReactNode } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { API_BASE } from '../api/base'
import { useServiceData } from '../context/ServiceDataContext'
import { cx } from '../utils/format'
import { ErrorPanel } from './ErrorPanel'

interface NavItemProps {
  to: string
  match: (pathname: string) => boolean
  children: ReactNode
}

function NavItem({ to, match, children }: NavItemProps) {
  const location = useLocation()
  const active = match(location.pathname)
  return (
    <Link
      to={to}
      className={cx('app__nav-link', active && 'is-active')}
      aria-current={active ? 'page' : undefined}
    >
      {children}
    </Link>
  )
}

/** 全局骨架：顶部导航 + 后端地址/刷新 + 页面内容。 */
export function AppLayout() {
  const { refresh, refreshing, error, lastUpdated } = useServiceData()

  return (
    <div className="app">
      <header className="app__header">
        <div className="app__brand">
          <span className="app__logo">PureCCL</span>
          <span className="app__subtitle">算法 → 流矩阵</span>
        </div>

        <nav className="app__nav" aria-label="主导航">
          <NavItem to="/workflow/upload-algorithm" match={(path) => path.startsWith('/workflow')}>
            主线流程
          </NavItem>
          <NavItem to="/generate" match={(path) => path.startsWith('/generate')}>
            生成流矩阵
          </NavItem>
          <NavItem to="/check" match={(path) => path.startsWith('/check')}>
            检验算法流
          </NavItem>
          <NavItem to="/algorithms" match={(path) => path.startsWith('/algorithms')}>
            算法库
          </NavItem>
          <NavItem to="/inputs" match={(path) => path.startsWith('/inputs')}>
            input.json
          </NavItem>
          <NavItem to="/flows" match={(path) => path.startsWith('/flows')}>
            flowCSV
          </NavItem>
        </nav>

        <div className="app__actions">
          <span className="app__api" title="后端 API 地址">
            {API_BASE}
          </span>
          <button
            type="button"
            className="btn btn--ghost"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            {refreshing ? '刷新中…' : '刷新数据'}
          </button>
        </div>
      </header>

      {error ? (
        <div className="app__banner">
          <ErrorPanel error={error} title="数据加载失败" />
        </div>
      ) : null}

      <main className="app__main">
        <Outlet />
      </main>

      <footer className="app__footer">
        <span>PureCCLService 前端</span>
        {lastUpdated ? <span>数据更新于 {lastUpdated.toLocaleTimeString()}</span> : null}
      </footer>
    </div>
  )
}
