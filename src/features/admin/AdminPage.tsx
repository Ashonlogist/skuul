import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore, isAdminAuthed } from '../../context/store'
import { Avatar, Button, Card, Icon, Input, SegmentedControl, toast, Spinner, EmptyState, type IconName } from '../../components/ui'
import { api } from '../../lib/useData'
import type { AdminTab } from './types'
import { Dashboard, Users, Schools, Moderation, Payments, Content, Competitions, NewsAdmin, Analytics, Audit, Settings } from './tabs'

export function AdminGate({ children }: { children?: React.ReactNode }) {
  if (!isAdminAuthed()) return <Navigate to="/admin/login" replace />
  return <>{children}</>
}

export function AdminLoginPage() {
  const { t } = useTranslation()
  const setAdmin = useAppStore((s) => s.setAdmin)
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)

  if (isAdminAuthed()) return <Navigate to="/admin" replace />

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await api.adminLogin(username, password)
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? 'Invalid credentials', 'error')
    setAdmin(res.data)
    toast('Welcome back, admin', 'success')
    navigate('/admin')
  }

  return (
    <div className="page" style={{ maxWidth: 420, margin: '0 auto', paddingTop: 48 }}>
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <span className="module-icon" style={{ margin: '0 auto', background: 'var(--blue-100)', color: 'var(--blue-800)' }}><Icon name="shield" size={26} /></span>
        <h2 style={{ fontSize: 20, margin: '12px 0 0' }}>Skuul Admin</h2>
        <p className="small muted">Sign in to the platform control room.</p>
      </div>
      <form onSubmit={submit} className="stack">
        <Card>
          <Input label="Username" value={username} onChange={(e) => setUsername(e.target.value)} required autoCapitalize="none" />
          <Input label="Password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </Card>
        <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : 'Sign in'}</Button>
        <p className="small muted" style={{ textAlign: 'center' }}>Demo: <code>ashonlogist</code> / <code>Ashinting@1st</code></p>
      </form>
    </div>
  )
}

const TABS: { id: AdminTab; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'home' },
  { id: 'users', label: 'Users', icon: 'users' },
  { id: 'schools', label: 'Schools', icon: 'schools' },
  { id: 'moderation', label: 'Moderation', icon: 'flag' },
  { id: 'payments', label: 'Payments', icon: 'money' },
  { id: 'content', label: 'Content', icon: 'book' },
  { id: 'competitions', label: 'Competitions', icon: 'trophy' },
  { id: 'news', label: 'News', icon: 'news' },
  { id: 'analytics', label: 'Analytics', icon: 'spark' },
  { id: 'audit', label: 'Audit', icon: 'shield' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
]

export function AdminPanelPage({ tab }: { tab: AdminTab }) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setAdmin = useAppStore((s) => s.setAdmin)
  const { data: analytics, loading: analyticsLoading } = useApiData(() => api.getAnalytics(), [])
  const { data: users, refresh: refUsers } = useApiData(() => api.listAllUsers(), [])
  const { data: schools } = useApiData(() => api.listSchools(), [])
  const { data: reports, refresh: refReports } = useApiData(() => api.listReports(), [])
  const { data: audits, refresh: refAudits } = useApiData(() => api.listAuditLog(), [])
  const { data: pool } = useApiData(() => api.getPayoutPoolHealth(), [])
  const { data: weights, refresh: refWeights } = useApiData(() => api.getCreatorScoreWeights(), [])
  const { data: news, refresh: refNews } = useApiData(() => api.listNews(), [])
  const { data: comps } = useApiData(() => api.listCompetitions(), [])

  async function logout() {
    await api.adminLogout()
    setAdmin(null)
    navigate('/')
  }

  return (
    <div className="admin-shell">
      <header className="admin-topbar">
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <span className="module-icon" style={{ width: 30, height: 30, background: 'var(--blue-100)', color: 'var(--blue-800)' }}><Icon name="shield" size={16} /></span>
          <strong>Skuul Admin</strong>
          <span className="small faint">· {tab}</span>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-secondary btn-sm" onClick={logout}>Sign out</button>
        </div>
      </header>

      <nav className="admin-tabs">
        {TABS.map((tb) => (
          <button key={tb.id} className={`admin-tab ${tab === tb.id ? 'admin-tab-active' : ''}`} onClick={() => navigate(`/admin${tb.id === 'dashboard' ? '' : '/' + tb.id}`)}>
            <Icon name={tb.icon} size={16} /> {tb.label}
          </button>
        ))}
      </nav>

      <main className="admin-body">
        {tab === 'dashboard' && <Dashboard analytics={analytics} pool={pool} counts={{ users: users?.length ?? 0, schools: schools?.length ?? 0, reports: reports?.filter((r) => r.status === 'open').length ?? 0, audits: audits?.length ?? 0 }} />}
        {tab === 'users' && <Users users={users ?? []} refresh={refUsers} />}
        {tab === 'schools' && <Schools schools={schools ?? []} />}
        {tab === 'moderation' && <Moderation reports={reports ?? []} refresh={refReports} />}
        {tab === 'payments' && <Payments pool={pool} users={users ?? []} />}
        {tab === 'content' && <Content />}
        {tab === 'competitions' && <Competitions comps={comps ?? []} />}
        {tab === 'news' && <NewsAdmin news={news ?? []} refresh={refNews} />}
        {tab === 'analytics' && <Analytics analytics={analytics} loading={analyticsLoading} />}
        {tab === 'audit' && <Audit audits={audits ?? []} refresh={refAudits} />}
        {tab === 'settings' && <Settings weights={weights} refresh={refWeights} />}
      </main>
    </div>
  )
}
