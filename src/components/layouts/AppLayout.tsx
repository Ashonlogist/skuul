import { type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Icon, type IconName, Avatar } from '../ui'
import { ThemeToggle } from '../ui/ThemeToggle'
import { Dwennimmen } from '../brand/Adinkra'
import { useAppStore, api } from '../../context/store'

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
    '/leaderboards': 'nav.competitions',
    '/news': 'nav.news',
    '/events': 'nav.events',
    '/profile': 'nav.profile',
    '/guardian': 'nav.guardian',
    '/payments': 'payments.balance',
  }
  const showTopbar = Object.keys(topTitle).some((p) => location.pathname === p)
  const isReels = location.pathname.startsWith('/reels')

  return (
    <div className="app">
      {showTopbar && (
        <header className="topbar">
          <Link to="/" className="brand" style={{ textDecoration: 'none' }}>
            <span className="brand-logo"><Dwennimmen size={20} /></span>
            <span className="brand-name" style={{ fontSize: '1.125rem' }}>Skuul</span>
          </Link>
          <span className="topbar-title" style={{ textAlign: 'center', marginLeft: 8 }}>{t(topTitle[location.pathname] ?? '')}</span>
          <div className="topbar-actions">
            <ThemeToggle />
            <NavLink to="/notifications" className="icon-btn" aria-label={t('nav.notifications')}>
              <Icon name="notifications" size={20} />
            </NavLink>
            <NavLink to="/search" className="icon-btn" aria-label={t('common.search')}>
              <Icon name="search" size={20} />
            </NavLink>
            <button className="icon-btn" onClick={handleLogout} aria-label={t('common.signOut', 'Sign out')} title={t('common.signOut', 'Sign out')}>
              <Icon name="logout" size={20} />
            </button>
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
        <div className="page-enter" key={location.pathname}>
          {children}
        </div>
      </main>

      {!isReels && (
        <nav className="nav" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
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
