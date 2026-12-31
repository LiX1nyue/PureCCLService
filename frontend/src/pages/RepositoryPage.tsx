import { NavLink, Outlet } from 'react-router'
import { PageHeader } from '../components/Card'
import { cx } from '../utils/format'

const tabs = [
  { to: '/repository/algorithms', label: '算法库' },
  { to: '/repository/inputs', label: 'input.json' },
  { to: '/repository/flows', label: 'flowCSV' },
]

/** 文件仓库：集中管理算法、input.json 与 flowCSV，通过子页面切换。 */
export default function RepositoryPage() {
  return (
    <div className="page">
      <PageHeader title="文件仓库" description="集中管理已上传的算法、input.json 与生成的 flowCSV。" />
      <nav className="subnav" aria-label="文件仓库子页面">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            className={({ isActive }) => cx('subnav__link', isActive && 'is-active')}
          >
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Outlet />
    </div>
  )
}
