import React, { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Home,
  BookOpen,
  Radio,
  PlayCircle,
  ClipboardCheck,
  MessageSquare,
  Users,
  School as SchoolIcon,
  ShoppingBag,
  FileText,
  FlaskConical,
  Award,
  Trophy,
  Newspaper,
  Wallet,
  Bell,
  User as UserIcon,
  ShieldCheck,
  Menu,
  X,
  Search,
  WifiOff,
  Wifi,
  LogOut,
  LogIn,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useToast } from '../../context/ToastContext'
import { api } from '../../lib/api'
import { Avatar, BrandLogo, Button, Modal, ThemeToggle } from '../ui'
import { cn, levelLabel } from '../../lib/utils'

interface NavItem {
  to: string
  label: string
  icon: React.ComponentType<{ className?: string }>
}

const NAV_GROUPS: Array<{ title: string; items: NavItem[] }> = [
  {
    title: 'Learn',
    items: [
      { to: '/home', label: 'Dashboard', icon: Home },
      { to: '/courses', label: 'Courses', icon: BookOpen },
      { to: '/classrooms', label: 'Live Rooms', icon: Radio },
      { to: '/reels', label: 'Reels', icon: PlayCircle },
      { to: '/tests', label: 'Exams & Tests', icon: ClipboardCheck },
      { to: '/grades', label: 'Grades & GPA', icon: Award },
    ],
  },
  {
    title: 'Community',
    items: [
      { to: '/qa', label: 'Q&A Forum', icon: MessageSquare },
      { to: '/clubs', label: 'Clubs', icon: Users },
      { to: '/schools', label: 'Schools', icon: SchoolIcon },
      { to: '/competitions', label: 'Competitions', icon: Trophy },
      { to: '/news', label: 'News & Events', icon: Newspaper },
    ],
  },
  {
    title: 'Create & Earn',
    items: [
      { to: '/marketplace', label: 'Marketplace', icon: ShoppingBag },
      { to: '/posts', label: 'Guides & Posts', icon: FileText },
      { to: '/research', label: 'Research Lab', icon: FlaskConical },
      { to: '/creator', label: 'Creator Studio', icon: Wallet },
    ],
  },
]

const MOBILE_TABS: NavItem[] = [
  { to: '/home', label: 'Home', icon: Home },
  { to: '/courses', label: 'Courses', icon: BookOpen },
  { to: '/reels', label: 'Reels', icon: PlayCircle },
  { to: '/classrooms', label: 'Live', icon: Radio },
]

export function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, dataSaver, toggleDataSaver, unreadCount, logout } = useAuth()
  const { info } = useToast()
  const location = useLocation()
  const navigate = useNavigate()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearchOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const isActive = (to: string) =>
    location.pathname === to || (to !== '/home' && location.pathname.startsWith(to + '/'))

  const handleLogout = async () => {
    await logout()
    info('Signed out')
    navigate('/auth')
  }

  return (
    <div className="min-h-screen bg-bg text-ink flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 border-r border-line bg-surface sticky top-0 h-screen">
        <div className="h-16 px-5 flex items-center justify-between border-b border-line">
          <Link to="/home">
            <BrandLogo />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          {NAV_GROUPS.map((group) => (
            <div key={group.title}>
              <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted">
                {group.title}
              </p>
              <nav className="space-y-0.5">
                {group.items.map((item) => {
                  const active = isActive(item.to)
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={cn(
                        'flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                        active
                          ? 'bg-brand-soft text-brand font-semibold'
                          : 'text-muted hover:text-ink hover:bg-surface2'
                      )}
                    >
                      <item.icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  )
                })}
              </nav>
            </div>
          ))}

          <div>
            <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted">
              System
            </p>
            <nav className="space-y-0.5">
              <Link
                to="/notifications"
                className={cn(
                  'flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                  isActive('/notifications') ? 'bg-brand-soft text-brand font-semibold' : 'text-muted hover:text-ink hover:bg-surface2'
                )}
              >
                <span className="flex items-center gap-3">
                  <Bell className="w-4 h-4 shrink-0" />
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-gold text-[#142030]">
                    {unreadCount}
                  </span>
                )}
              </Link>
              <Link
                to="/profile"
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                  isActive('/profile') ? 'bg-brand-soft text-brand font-semibold' : 'text-muted hover:text-ink hover:bg-surface2'
                )}
              >
                <UserIcon className="w-4 h-4 shrink-0" />
                Profile & Settings
              </Link>
              <Link
                to="/admin"
                className={cn(
                  'flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                  isActive('/admin') ? 'bg-brand-soft text-brand font-semibold' : 'text-muted hover:text-ink hover:bg-surface2'
                )}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                Admin Console
              </Link>
            </nav>
          </div>
        </div>

        {/* User Footer */}
        <div className="p-3 border-t border-line">
          {user ? (
            <div className="flex items-center gap-2.5 p-2 rounded-xl bg-surface2/70">
              <Link to="/profile" className="flex items-center gap-2.5 flex-1 min-w-0">
                <Avatar name={user.display_name} src={user.avatar_url} size="sm" />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-ink truncate">{user.display_name}</p>
                  <p className="text-[11px] text-muted truncate">{levelLabel(user.education_level)}</p>
                </div>
              </Link>
              <button
                onClick={handleLogout}
                title="Sign out"
                aria-label="Sign out"
                className="p-1.5 rounded-lg text-muted hover:text-ink hover:bg-surface transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link to="/auth">
              <Button full size="sm">
                <LogIn className="w-4 h-4" /> Sign in
              </Button>
            </Link>
          )}
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-30 h-16 bg-surface/90 backdrop-blur border-b border-line px-4 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden w-9 h-9 rounded-xl border border-line bg-surface flex items-center justify-center text-ink"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/home" className="lg:hidden">
              <BrandLogo />
            </Link>
            <button
              onClick={() => setSearchOpen(true)}
              className="hidden sm:flex items-center gap-2.5 h-9 px-3.5 rounded-xl bg-bg border border-line text-muted hover:text-ink hover:border-brand/40 text-xs w-64 lg:w-80 transition-colors"
            >
              <Search className="w-4 h-4 shrink-0" />
              <span className="flex-1 text-left truncate">Search courses, tests, clubs…</span>
              <kbd className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface2 border border-line">⌘K</kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSearchOpen(true)}
              className="sm:hidden w-9 h-9 rounded-full border border-line bg-surface flex items-center justify-center text-ink"
              aria-label="Search"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              onClick={() => {
                toggleDataSaver()
                info(!dataSaver ? 'Data-Saver enabled — lighter visuals' : 'Data-Saver disabled')
              }}
              title={dataSaver ? 'Data-Saver On' : 'Data-Saver Off'}
              aria-label="Toggle data saver mode"
              className={cn(
                'h-9 px-3 rounded-full border text-xs font-semibold flex items-center gap-1.5 transition-colors',
                dataSaver
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-accent'
                  : 'bg-surface border-line text-muted hover:text-ink'
              )}
            >
              {dataSaver ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{dataSaver ? 'Lite' : 'Data Saver'}</span>
            </button>
            <ThemeToggle />
            <Link
              to="/notifications"
              className="relative w-9 h-9 rounded-full border border-line bg-surface hover:bg-surface2 flex items-center justify-center text-ink transition-colors"
              aria-label="Notifications"
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-gold text-[#142030] text-[10px] font-bold flex items-center justify-center">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Link>
            {user && (
              <Link to="/profile" className="hidden sm:flex lg:hidden">
                <Avatar name={user.display_name} src={user.avatar_url} size="sm" />
              </Link>
            )}
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 lg:px-8 py-6 pb-24 lg:pb-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-surface/95 backdrop-blur border-t border-line safe-bottom">
        <div className="grid grid-cols-5 h-16">
          {MOBILE_TABS.map((item) => {
            const active = isActive(item.to)
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition-colors',
                  active ? 'text-brand' : 'text-muted'
                )}
              >
                <item.icon className="w-5 h-5" />
                <span>{item.label}</span>
              </Link>
            )
          })}
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="flex flex-col items-center justify-center gap-1 text-[10px] font-semibold text-muted"
          >
            <Menu className="w-5 h-5" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="absolute inset-0 bg-[#0c1118]/60" onClick={() => setDrawerOpen(false)} />
          <div className="relative z-10 w-72 max-w-[85vw] bg-surface h-full border-r border-line flex flex-col">
            <div className="h-16 px-4 flex items-center justify-between border-b border-line">
              <BrandLogo />
              <button
                onClick={() => setDrawerOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-surface2 flex items-center justify-center text-muted"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
              {NAV_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-widest text-muted">
                    {group.title}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        className={cn(
                          'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium',
                          isActive(item.to) ? 'bg-brand-soft text-brand font-semibold' : 'text-ink hover:bg-surface2'
                        )}
                      >
                        <item.icon className="w-4 h-4" />
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              <div className="border-t border-line pt-3 space-y-0.5">
                <Link to="/profile" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium hover:bg-surface2">
                  <UserIcon className="w-4 h-4" /> Profile & Settings
                </Link>
                <Link to="/admin" className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium hover:bg-surface2">
                  <ShieldCheck className="w-4 h-4" /> Admin Console
                </Link>
              </div>
            </div>
            <div className="p-3 border-t border-line">
              {user ? (
                <Button variant="outline" full size="sm" onClick={handleLogout}>
                  <LogOut className="w-4 h-4" /> Sign out ({user.display_name.split(' ')[0]})
                </Button>
              ) : (
                <Link to="/auth">
                  <Button full size="sm">Sign in</Button>
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  )
}

function GlobalSearchModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState<Array<{ type: string; title: string; subtitle: string; to: string }>>([])
  const [error, setError] = useState<string | null>(null)
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) {
      setQ('')
      setResults([])
      setError(null)
      return
    }
    const timer = window.setTimeout(async () => {
      const term = q.trim().toLowerCase()
      if (!term) {
        setResults([])
        setError(null)
        return
      }
      setBusy(true)
      setError(null)
      const [courses, clubs, tests, qa, schools, market] = await Promise.all([
        api.list<any>('courses', { limit: 30 }),
        api.list<any>('clubs', { limit: 30 }),
        api.list<any>('tests', { limit: 30 }),
        api.list<any>('qa_questions', { limit: 30 }),
        api.list<any>('schools', { limit: 30 }),
        api.list<any>('marketplace_items', { limit: 30 }),
      ])
      setBusy(false)
      if (!courses.ok && !clubs.ok && !tests.ok) {
        setError(courses.error ?? 'Search request failed')
        return
      }
      const hits: Array<{ type: string; title: string; subtitle: string; to: string }> = []
      for (const c of courses.data ?? []) {
        if (`${c.title} ${c.subject} ${c.education_level}`.toLowerCase().includes(term)) {
          hits.push({ type: 'Course', title: c.title, subtitle: `${c.subject} · ${c.education_level}`, to: `/courses/${c.id}` })
        }
      }
      for (const t of tests.data ?? []) {
        if (`${t.title} ${t.subject} ${t.exam_type}`.toLowerCase().includes(term)) {
          hits.push({ type: 'Test', title: t.title, subtitle: `${t.exam_type} · ${t.subject}`, to: `/tests/${t.id}` })
        }
      }
      for (const cl of clubs.data ?? []) {
        if (`${cl.name} ${cl.description}`.toLowerCase().includes(term)) {
          hits.push({ type: 'Club', title: cl.name, subtitle: cl.affiliation_status, to: '/clubs' })
        }
      }
      for (const item of qa.data ?? []) {
        if (`${item.title} ${item.subject}`.toLowerCase().includes(term)) {
          hits.push({ type: 'Q&A', title: item.title, subtitle: item.subject, to: '/qa' })
        }
      }
      for (const s of schools.data ?? []) {
        if (`${s.name} ${s.short_name || ''} ${s.city || ''}`.toLowerCase().includes(term)) {
          hits.push({ type: 'School', title: s.name, subtitle: `${s.city || ''} ${s.region || ''}`.trim(), to: '/schools' })
        }
      }
      for (const m of market.data ?? []) {
        if (`${m.title} ${m.description || ''}`.toLowerCase().includes(term)) {
          hits.push({ type: 'Marketplace', title: m.title, subtitle: m.kind, to: '/marketplace' })
        }
      }
      setResults(hits.slice(0, 12))
    }, 220)
    return () => window.clearTimeout(timer)
  }, [q, open])

  return (
    <Modal open={open} onClose={onClose} title="Search Skuul" subtitle="Live search across database records">
      <div className="space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Type a course, exam, school, club, or question…"
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-line bg-bg text-sm text-ink focus:outline-none focus:border-brand"
          />
        </div>
        {busy && <p className="text-xs text-muted py-4 text-center">Searching…</p>}
        {error && <p className="text-xs text-red-500 py-2">{error}</p>}
        {!busy && !error && q.trim() && results.length === 0 && (
          <p className="text-sm text-muted py-6 text-center">No matches found for “{q}”.</p>
        )}
        {!busy && results.length > 0 && (
          <div className="divide-y divide-line border border-line rounded-xl overflow-hidden">
            {results.map((r, i) => (
              <button
                key={`${r.type}-${r.title}-${i}`}
                onClick={() => {
                  onClose()
                  navigate(r.to)
                }}
                className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left bg-surface hover:bg-surface2 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink truncate">{r.title}</p>
                  <p className="text-xs text-muted truncate">{r.subtitle}</p>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-soft text-brand shrink-0">
                  {r.type}
                </span>
              </button>
            ))}
          </div>
        )}
        {!q.trim() && (
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'Courses', to: '/courses' },
              { label: 'Live Rooms', to: '/classrooms' },
              { label: 'Exams & Tests', to: '/tests' },
              { label: 'Marketplace', to: '/marketplace' },
              { label: 'Q&A Forum', to: '/qa' },
              { label: 'Schools', to: '/schools' },
            ].map((chip) => (
              <button
                key={chip.to}
                onClick={() => {
                  onClose()
                  navigate(chip.to)
                }}
                className="px-3 py-1.5 rounded-full border border-line bg-surface2 text-xs font-semibold text-ink hover:border-brand/40"
              >
                {chip.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}
