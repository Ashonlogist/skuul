import { type ReactNode } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon, type IconName, Avatar } from '../ui'
import { ThemeToggle } from '../ui/ThemeToggle'
import { useAppStore } from '../../context/store'

const NAV_ITEMS: { to: string; icon: IconName; labelKey: string; end?: boolean }[] = [
  { to: '/', icon: 'home', labelKey: 'nav.home', end: true },
  { to: '/reels', icon: 'reels', labelKey: 'nav.reels' },
  { to: '/courses', icon: 'courses', labelKey: 'nav.courses' },
  { to: '/marketplace', icon: 'marketplace', labelKey: 'nav.marketplace' },
  { to: '/profile', icon: 'profile', labelKey: 'nav.profile' },
]

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <span className="brand">
      <span className="brand-logo">
        <Icon name="auntie" size={20} />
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

export function AppLayout({ children }: { children: ReactNode }) {
  const user = useAppStore((s) => s.user)
  const { t } = useTranslation()
  const location = useLocation()
  const guardianGate = user?.requiresGuardian && user.guardianConsentStatus !== 'granted'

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
    '/leaderboards': 'nav.competitions',
    '/news': 'nav.news',
    '/events': 'nav.events',
    '/profile': 'nav.profile',
    '/guardian': 'nav.guardian',
    '/payments': 'payments.balance',
  }
  const showTopbar = Object.keys(topTitle).some((p) => location.pathname === p)

  return (
    <div className="app">
      {showTopbar && (
        <header className="topbar">
          <Link to="/" className="brand" style={{ textDecoration: 'none' }}>
            <span className="brand-logo"><Icon name="auntie" size={18} /></span>
            <span className="brand-name" style={{ fontSize: 18 }}>Skuul</span>
          </Link>
          <span className="topbar-title" style={{ textAlign: 'center', marginLeft: 8 }}>{t(topTitle[location.pathname] ?? '')}</span>
          <div className="topbar-actions">
            <ThemeToggle />
            <NavLink to="/notifications" className="icon-btn" aria-label={t('nav.notifications')}>
              <Icon name="notifications" />
            </NavLink>
            <NavLink to="/search" className="icon-btn" aria-label={t('common.search')}>
              <Icon name="search" />
            </NavLink>
          </div>
        </header>
      )}

      <main className={`app-main ${location.pathname.startsWith('/reels') ? 'no-nav' : ''}`}>
        {guardianGate && (
          <Link to="/profile" className="page" style={{ textDecoration: 'none' }}>
            <div className="badge badge-warn" style={{ width: '100%', justifyContent: 'center', padding: 8 }}>
              ⚠ {t('onboarding.pendingConsent')} — tap here
            </div>
          </Link>
        )}
        {children}
      </main>

      {!location.pathname.startsWith('/reels') && (
        <nav className="nav" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <Icon name={item.icon} size={22} />
              {t(item.labelKey)}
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
      <Icon name="auntie" size={size * 0.58} />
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
        <div className="row-title">{user.displayName}</div>
        <div className="small faint">{user.teacherVerificationTier !== 'none' ? 'Teacher' : 'Skuuldent'}</div>
      </div>
    </div>
  )
}
