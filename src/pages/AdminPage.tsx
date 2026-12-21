import { useEffect, useState } from 'react'
import { ShieldCheck, LogOut, RefreshCw } from 'lucide-react'
import { api } from '../lib/api'
import type {
  AdminAuditLog,
  AdminSession,
  GuardianConsent,
  Payout,
  Report,
  SchoolClaim,
  User,
} from '../lib/types'
import { useToast } from '../context/ToastContext'
import {
  Badge,
  Button,
  Card,
  Input,
  Label,
  LoadingState,
  PageHeader,
  StatCard,
  Tabs,
} from '../components/ui'
import { formatDate, formatGHS, nowIso } from '../lib/utils'

const ADMIN_KEY = 'skuul.admin.session'

export function AdminPage() {
  const { success, error: showError } = useToast()
  const [admin, setAdmin] = useState<AdminSession | null>(() => {
    try {
      const raw = localStorage.getItem(ADMIN_KEY)
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [authBusy, setAuthBusy] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)

  const [tab, setTab] = useState<'users' | 'payouts' | 'reports' | 'claims' | 'guardians' | 'audit'>('users')
  const [loading, setLoading] = useState(false)
  const [users, setUsers] = useState<User[]>([])
  const [payouts, setPayouts] = useState<Payout[]>([])
  const [reports, setReports] = useState<Report[]>([])
  const [claims, setClaims] = useState<SchoolClaim[]>([])
  const [guardians, setGuardians] = useState<GuardianConsent[]>([])
  const [audits, setAudits] = useState<AdminAuditLog[]>([])

  const loadAll = async () => {
    setLoading(true)
    const [u, p, r, c, g, a] = await Promise.all([
      api.list<User>('users', { limit: 100 }),
      api.list<Payout>('payouts', { limit: 100 }),
      api.list<Report>('reports', { limit: 100 }),
      api.list<SchoolClaim>('school_claims', { limit: 100 }),
      api.list<GuardianConsent>('guardian_consents', { limit: 100 }),
      api.list<AdminAuditLog>('admin_audit_log', { limit: 100 }),
    ])
    setLoading(false)
    setUsers(u.data ?? [])
    setPayouts(p.data ?? [])
    setReports(r.data ?? [])
    setClaims(c.data ?? [])
    setGuardians(g.data ?? [])
    setAudits(a.data ?? [])
  }

  useEffect(() => {
    if (admin) loadAll()
  }, [admin])

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)
    setAuthBusy(true)
    const res = await api.adminLogin(username.trim(), password)
    setAuthBusy(false)
    if (!res.ok || !res.data) {
      setAuthError(res.error ?? 'Invalid admin credentials')
      return
    }
    setAdmin(res.data)
    try { localStorage.setItem(ADMIN_KEY, JSON.stringify(res.data)) } catch {}
    success('Signed into Admin Console')
  }

  const handleLogout = async () => {
    await api.adminLogout()
    setAdmin(null)
    try { localStorage.removeItem(ADMIN_KEY) } catch {}
  }

  const logAudit = (action: string, targetType: string, targetId: string, detail: string) =>
    api.create('admin_audit_log', {
      actor_user_id: admin?.adminUserId ?? null,
      action,
      target_type: targetType,
      target_id: targetId,
      detail,
    })

  const updatePayout = async (p: Payout, status: 'approved' | 'rejected') => {
    const res = await api.update('payouts', p.id, { status, reviewed_at: nowIso() })
    if (!res.ok) return showError(res.error ?? 'Failed to update payout.')
    await logAudit(`PAYOUT_${status.toUpperCase()}`, 'payout', p.id, `${status} ${formatGHS(p.amount_cedis)}`)
    success(`Payout ${status}`)
    loadAll()
  }

  const updateReport = async (r: Report, status: string) => {
    const res = await api.update('reports', r.id, { status, reviewed_at: nowIso() })
    if (!res.ok) return showError(res.error ?? 'Failed to update report.')
    await logAudit(`REPORT_${status.toUpperCase()}`, 'report', r.id, r.reason)
    success(`Report marked ${status}`)
    loadAll()
  }

  const updateClaim = async (c: SchoolClaim, status: 'approved' | 'rejected') => {
    const res = await api.update('school_claims', c.id, { status, reviewed_at: nowIso() })
    if (!res.ok) return showError(res.error ?? 'Failed to update claim.')
    if (status === 'approved') {
      await api.update('schools', c.school_id, { verification_tier: 'official', official_badge: 1, admin_user_id: c.claimant_user_id })
    }
    await logAudit(`CLAIM_${status.toUpperCase()}`, 'school_claim', c.id, c.proof_note)
    success(`School claim ${status}`)
    loadAll()
  }

  const toggleDisableUser = async (u: User) => {
    const next = Number(u.disabled) ? 0 : 1
    const res = await api.update('users', u.id, { disabled: next })
    if (!res.ok) return showError(res.error ?? 'Failed to update user.')
    await logAudit(next ? 'SUSPEND_USER' : 'ENABLE_USER', 'user', u.id, u.email)
    success(next ? 'User suspended' : 'User restored')
    loadAll()
  }

  if (!admin) {
    return (
      <div className="max-w-md mx-auto py-12">
        <Card className="p-7 space-y-5">
          <div className="text-center space-y-1.5">
            <ShieldCheck className="w-8 h-8 text-brand mx-auto" />
            <h1 className="text-2xl font-bold text-ink">Admin Console</h1>
            <p className="text-xs text-muted">Sign in with your platform admin credentials.</p>
          </div>
          {authError && (
            <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-700 dark:text-red-400">
              {authError}
            </div>
          )}
          <form onSubmit={handleLogin} className="space-y-4">
            <div><Label>Username</Label><Input value={username} onChange={(e) => setUsername(e.target.value)} required /></div>
            <div><Label>Password</Label><Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></div>
            <Button type="submit" full loading={authBusy}>Sign in as admin</Button>
          </form>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Signed in as ${admin.username}`}
        title="Admin Console"
        description="Manage users, moderation reports, payouts, school claims, and audit logs."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={loadAll}><RefreshCw className="w-4 h-4" /> Refresh</Button>
            <Button variant="ghost" size="sm" onClick={handleLogout}><LogOut className="w-4 h-4" /> Sign out</Button>
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Users" value={users.length} icon={ShieldCheck} tone="brand" />
        <StatCard label="Pending payouts" value={payouts.filter((p) => p.status === 'pending').length} icon={ShieldCheck} tone="gold" />
        <StatCard label="Open reports" value={reports.filter((r) => r.status === 'pending').length} icon={ShieldCheck} tone="brand" />
        <StatCard label="Pending claims" value={claims.filter((c) => c.status === 'pending').length} icon={ShieldCheck} tone="green" />
      </div>

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'users', label: 'Users', count: users.length },
          { id: 'payouts', label: 'Payouts', count: payouts.length },
          { id: 'reports', label: 'Reports', count: reports.length },
          { id: 'claims', label: 'School Claims', count: claims.length },
          { id: 'guardians', label: 'Guardians', count: guardians.length },
          { id: 'audit', label: 'Audit Log', count: audits.length },
        ]}
      />

      {loading ? (
        <LoadingState />
      ) : tab === 'users' ? (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface2 text-xs text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Name</th>
                  <th className="px-4 py-3 text-left">Email</th>
                  <th className="px-4 py-3 text-left">Role</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-4 py-3 font-semibold">{u.display_name}</td>
                    <td className="px-4 py-3 text-muted">{u.email}</td>
                    <td className="px-4 py-3"><Badge tone="brand">{u.role}</Badge></td>
                    <td className="px-4 py-3"><Badge tone={Number(u.disabled) ? 'red' : 'green'}>{Number(u.disabled) ? 'Suspended' : 'Active'}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <Button size="xs" variant="outline" onClick={() => toggleDisableUser(u)}>
                        {Number(u.disabled) ? 'Restore' : 'Suspend'}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : tab === 'payouts' ? (
        <div className="space-y-3">
          {payouts.length === 0 ? <Card className="text-sm text-muted py-6 text-center">No payout requests.</Card> : payouts.map((p) => (
            <Card key={p.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink">{formatGHS(p.amount_cedis)} · {p.momo_provider} ({p.momo_number})</p>
                <p className="text-xs text-muted">{formatDate(p.created_at)}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={p.status === 'approved' ? 'green' : p.status === 'rejected' ? 'red' : 'gold'}>{p.status}</Badge>
                {p.status === 'pending' && (
                  <>
                    <Button size="xs" onClick={() => updatePayout(p, 'approved')}>Approve</Button>
                    <Button size="xs" variant="danger" onClick={() => updatePayout(p, 'rejected')}>Reject</Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : tab === 'reports' ? (
        <div className="space-y-3">
          {reports.length === 0 ? <Card className="text-sm text-muted py-6 text-center">No reports.</Card> : reports.map((r) => (
            <Card key={r.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink">{r.target_type} · {r.target_id}</p>
                <p className="text-xs text-muted">{r.reason}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge>{r.status}</Badge>
                {r.status === 'pending' && (
                  <>
                    <Button size="xs" onClick={() => updateReport(r, 'resolved')}>Resolve</Button>
                    <Button size="xs" variant="outline" onClick={() => updateReport(r, 'dismissed')}>Dismiss</Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : tab === 'claims' ? (
        <div className="space-y-3">
          {claims.length === 0 ? <Card className="text-sm text-muted py-6 text-center">No school claims.</Card> : claims.map((c) => (
            <Card key={c.id} className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink">School: {c.school_id}</p>
                <p className="text-xs text-muted">{c.proof_note}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge>{c.status}</Badge>
                {c.status === 'pending' && (
                  <>
                    <Button size="xs" onClick={() => updateClaim(c, 'approved')}>Approve</Button>
                    <Button size="xs" variant="danger" onClick={() => updateClaim(c, 'rejected')}>Reject</Button>
                  </>
                )}
              </div>
            </Card>
          ))}
        </div>
      ) : tab === 'guardians' ? (
        <div className="space-y-3">
          {guardians.length === 0 ? <Card className="text-sm text-muted py-6 text-center">No guardian consents.</Card> : guardians.map((g) => (
            <Card key={g.id} className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-ink">{g.guardian_name}</p>
                <p className="text-xs text-muted">{g.guardian_phone} · {formatDate(g.created_at)}</p>
              </div>
              <Badge>{g.status}</Badge>
            </Card>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {audits.length === 0 ? <Card className="text-sm text-muted py-6 text-center">No audit entries.</Card> : audits.map((a) => (
            <Card key={a.id} className="p-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-bold text-brand">{a.action}</p>
                <p className="text-sm text-ink">{a.detail}</p>
              </div>
              <span className="text-[11px] text-muted shrink-0">{formatDate(a.created_at)}</span>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
