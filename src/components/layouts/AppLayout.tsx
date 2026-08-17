import { type ReactNode, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon, type IconName, Avatar } from '../ui'
import { ThemeToggle } from '../ui/ThemeToggle'
import { Dwennimmen } from '../brand/Adinkra'
import { useAppStore, api } from '../../context/store'

interface NavItem {
  to: string
  icon: IconName
  labelKey: string
  end?: boolean
  section?: string
}

const NAV_ITEMS: NavItem[] = [
  { to: '/', icon: 'home', labelKey: 'nav.home', end: true, section: 'main' },
  { to: '/reels', icon: 'reels', labelKey: 'nav.reels', section: 'main' },
  { to: '/courses', icon: 'courses', labelKey: 'nav.courses', section: 'main' },
  { to: '/marketplace', icon: 'marketplace', labelKey: 'nav.marketplace', section: 'main' },
  { to: '/tests', icon: 'tests', labelKey: 'nav.tests', section: 'learn' },
  { to: '/homework', icon: 'homework', labelKey: 'nav.homework', section: 'learn' },
  { to: '/classrooms', icon: 'classrooms', labelKey: 'nav.classrooms', section: 'learn' },
  { to: '/posts', icon: 'posts', labelKey: 'nav.posts', section: 'social' },
  { to: '/clubs', icon: 'clubs', labelKey: 'nav.clubs', section: 'social' },
  { to: '/competitions', icon: 'competitions', labelKey: 'nav.competitions', section: 'social' },
  { to: '/leaderboards', icon: 'leaderboards', labelKey: 'nav.leaderboards', section: 'social' },
  { to: '/research', icon: 'research', labelKey: 'nav.research', section: 'explore' },
  { to: '/news', icon: 'news', labelKey: 'nav.news', section: 'explore' },
  { to: '/events', icon: 'events', labelKey: 'nav.events', section: 'explore' },
  { to: '/schools', icon: 'schools', labelKey: 'nav.schools', section: 'explore' },
  { to: '/payments', icon: 'payments', labelKey: 'nav.payments', section: 'account' },
  { to: '/profile', icon: 'profile', labelKey: 'nav.profile', section: 'account' },
  { to: '/guardian', icon: 'guardian', labelKey: 'nav.guardian', section: 'account' },
]

const MOBILE_NAV_ITEMS: NavItem[] = [
  { to: '/', icon: 'home', labelKey: 'nav.home', end: true },
  { to: '/reels', icon: 'reels', labelKey: 'nav.reels' },
  { to: '/courses', icon: 'courses', labelKey: 'nav.courses' },
  { to: '/marketplace', icon: 'marketplace', labelKey: 'nav.marketplace' },
  { to: '/profile', icon: 'profile', labelKey: 'nav.profile' },
]

const SECTIONS: { key: string; labelKey: string }[] = [
  { key: 'main', labelKey: 'sidebar.main' },
  { key: 'learn', labelKey: 'sidebar.learn' },
  { key: 'social', labelKey: 'sidebar.social' },
  { key: 'explore', labelKey: 'sidebar.explore' },
  { key: 'account', labelKey: 'sidebar.account' },
]

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <span className="brand-logo">
        <Dwennimmen size={22} />
      </span>
      {!compact && (
        <span className="brand-name">
          Skuul
          <small>students teach · students learn</small>
        </span>
      )}
    </span>
  )
}

function Sidebar() {
  const user = useAppStore((s) => s.user)
  const setUser = useAppStore((s) => s.setUser)
  const { t } = useTranslation()
  const navigate = useNavigate()
  const location = useLocation()

  const handleLogout = async () => {
    try { await api.logout() } catch { /* ok */ }
    setUser(null as any)
    navigate('/auth')
  }

  const grouped = SECTIONS.map((sec) => ({
    ...sec,
    items: NAV_ITEMS.filter((n) => n.section === sec.key),
  }))

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <Link to="/" className="sidebar-brand">
          <span className="brand-logo"><Dwennimmen size={20} /></span>
          <span className="brand-name">
            Skuul
            <small>students teach · students learn</small>
          </span>
        </Link>
      </div>

      <nav className="sidebar-nav">
        {grouped.map((sec) => (
          <div key={sec.key}>
            <div className="sidebar-section">{t(sec.labelKey)}</div>
            {sec.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              >
                <Icon name={item.icon} size={20} />
                <span>{t(item.labelKey)}</span>
              </NavLink>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-footer">
        <NavLink to="/notifications" className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`} style={{ marginBottom: 4 }}>
          <Icon name="notifications" size={20} />
          <span>{t('nav.notifications')}</span>
        </NavLink>
        <div className="sidebar-user" onClick={handleLogout} role="button" tabIndex={0}>
          <Avatar name={user?.displayName ?? '?'} url={user?.avatarUrl} size={32} />
          <div className="sidebar-user-info">
            <div className="sidebar-user-name">{user?.displayName}</div>
            <div className="sidebar-user-role">{user?.teacherVerificationTier !== 'none' ? 'Teacher' : 'Skuuldent'}</div>
          </div>
          <Icon name="logout" size={18} />
        </div>
      </div>
    </aside>
  )
}

export function AppLayout({ children }: { children: ReactNode }) {
  const user = useAppStore((s) => s.user)
  const setUser = useAppStore((s) => s.setUser)
  const { t } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const guardianGate = user?.requiresGuardian && user.guardianConsentStatus !== 'granted'

  const handleLogout = async () => {
    try { await api.logout() } catch { /* ok */ }
    setUser(null as any)
    navigate('/auth')
  }

  const topTitle: Record<string, string> = {
    '/home': 'nav.home',
    '/courses': 'nav.courses',
    '/homework': 'nav.homework',
    '/classrooms': 'nav.classrooms',
    '/reels': 'nav.reels',
    '/posts': 'nav.posts',
    '/research': 'nav.research',
    '/tests': 'nav.tests',
    '/marketplace': 'nav.marketplace',
    '/schools': 'nav.schools',
    '/clubs': 'nav.clubs',
    '/competitions': 'nav.competitions',
    '/leaderboards': 'nav.leaderboards',
    '/news': 'nav.news',
    '/events': 'nav.events',
    '/profile': 'nav.profile',
    '/guardian': 'nav.guardian',
    '/payments': 'payments.balance',
    '/notifications': 'nav.notifications',
  }
  const showTopbar = Object.keys(topTitle).some((p) => location.pathname === p)
  const isReels = location.pathname.startsWith('/reels')

  return (
    <div className="app">
      <Sidebar />

      {showTopbar && (
        <header className="topbar">
          <span className="topbar-title">{t(topTitle[location.pathname] ?? '')}</span>
          <div className="topbar-actions">
            <NavLink to="/search" className="icon-btn" aria-label={t('common.search')}>
              <Icon name="search" size={20} />
            </NavLink>
            <ThemeToggle />
          </div>
        </header>
      )}

      <main className={`app-main ${isReels ? 'no-nav' : ''}`}>
        {guardianGate && (
          <Link to="/profile" className="page" style={{ textDecoration: 'none' }}>
            <div className="badge badge-warn" style={{ width: '100%', justifyContent: 'center', padding: 8 }}>
              ⚠ {t('onboarding.pendingConsent')} — tap here
            </div>
          </Link>
        )}
        <div className={isReels ? '' : 'page-enter'} key={location.pathname} style={isReels ? { flex: 1, display: 'flex', flexDirection: 'column' } : undefined}>
          {children}
        </div>
      </main>

      {!isReels && (
        <nav className="nav" aria-label="Primary">
          {MOBILE_NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <Icon name={item.icon} size={22} />
              <span>{t(item.labelKey)}</span>
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}

export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <span className="brand-logo" style={{ width: size, height: size, borderRadius: 12 }}>
      <Dwennimmen size={size * 0.5} />
    </span>
  )
}

export function UserChip() {
  const user = useAppStore((s) => s.user)
  if (!user) return null
  return (
    <div className="row" style={{ gap: 10 }}>
      <Avatar name={user.displayName} url={user.avatarUrl} />
      <div>
        <div className="card-title">{user.displayName}</div>
        <div className="small" style={{ color: 'var(--text-3)' }}>{user.teacherVerificationTier !== 'none' ? 'Teacher' : 'Skuuldent'}</div>
      </div>
    </div>
  )
}
