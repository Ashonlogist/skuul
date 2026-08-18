import { useEffect, useState } from 'react'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Button, Card, Icon, Input, toast, EmptyState, Spinner } from '../../components/ui'
import { api } from '../../lib/useData'
import type { User, School, ReportItem, AdminAuditLog, Competition, NewsPost, EventItem, Test, Club, QaQuestion, LongFormPost, MarketplaceItem } from '../../lib/types'
import type { AnalyticsSummary, PayoutPoolHealth, CreatorScoreWeights } from '../../lib/providers/types'
import type { IconName } from '../../components/ui'

function useAdminId() {
  return useAppStore((s) => s.adminSession)?.adminUserId ?? ''
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div style={{ marginBottom: 8 }}><label className="small muted" style={{ display: 'block', marginBottom: 4 }}>{label}</label>{children}</div>
}

// ========================= DASHBOARD ========================================

export function Dashboard({ analytics, pool, counts }: { analytics?: AnalyticsSummary; pool?: PayoutPoolHealth; counts: { users: number; schools: number; reports: number; audits: number } }) {
  const a = analytics ?? ({} as AnalyticsSummary)
  return (
    <div className="grid-cards" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
      <Stat label="Active skuuldents" value={String(a.activeSkuuldents ?? counts.users)} icon="users" />
      <Stat label="Total users" value={String(a.totalSkuuldents ?? counts.users)} icon="users" />
      <Stat label="Schools" value={String(counts.schools)} icon="schools" />
      <Stat label="Open reports" value={String(counts.reports)} icon="flag" />
      <Stat label="Payout pool pending" value={`GH₵${(pool?.pendingCedis ?? a.payoutPool?.pendingCedis ?? 0).toFixed(0)}`} icon="money" />
      <Stat label="Subscription revenue" value={`GH₵${(a.subscriptionRevenueCedis ?? 0).toFixed(0)}`} icon="spark" />
      <Stat label="Audit entries" value={String(counts.audits)} icon="shield" />
      <Stat label="Moderation queue" value={String(a.contentModerationQueue ?? 0)} icon="book" />
    </div>
  )
}

function Stat({ label, value, icon }: { label: string; value: string; icon: IconName }) {
  return (
    <Card className="card-tappable" style={{ padding: 14 }}>
      <span className="module-icon" style={{ width: 32, height: 32, background: 'var(--primary-light)', color: 'var(--primary)' }}><Icon name={icon} size={16} /></span>
      <div style={{ fontSize: 22, fontWeight: 800, marginTop: 8 }}>{value}</div>
      <div className="small muted">{label}</div>
    </Card>
  )
}

// ========================= USERS ============================================

const ROLES = ['skuuldent', 'teacher', 'platform_admin']
const TIERS = ['none', 'self_attested', 'school_vouched']

export function Users({ users, refresh }: { users: User[]; refresh: () => void }) {
  const [q, setQ] = useState('')
  const [editingId, setEditingId] = useState<string | null>(null)
  const adminId = useAdminId()
  const filtered = users.filter((u) => (u.displayName + u.email + u.role).toLowerCase().includes(q.toLowerCase()))

  async function toggleSuspend(u: User) {
    const res = await api.suspendUser(u.id, !u.disabled, adminId)
    if (res.ok) { toast(u.disabled ? 'Reinstated' : 'Suspended', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function setRole(u: User, role: string) {
    const res = await api.setUserRole(u.id, role, adminId)
    if (res.ok) { toast('Role updated', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function setTier(u: User, tier: string) {
    const res = await api.setUserVerification(u.id, { teacherVerificationTier: tier as User['teacherVerificationTier'] }, adminId)
    if (res.ok) { toast('Verification updated', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function deleteUser(u: User) {
    if (!confirm(`Delete ${u.displayName}? This cannot be undone.`)) return
    const res = await api.deleteUser(u.id, adminId)
    if (res.ok) { toast('User deleted', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  return (
    <div>
      <Input placeholder="Search by name, email, or role…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
      {filtered.map((u) => (
        <Card key={u.id} className="card-row" style={{ marginBottom: 8 }}>
          <Avatar name={u.displayName} size={36} />
          <div className="card-body" style={{ flex: 1 }}>
            <div className="card-title">{u.displayName} {u.disabled && <span className="badge badge-danger">suspended</span>}</div>
            <div className="card-sub">{u.email} · {u.role} · {u.educationLevel}</div>
            {editingId === u.id && (
              <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <Field label="Role">
                  <select className="badge" value={u.role} onChange={(e) => setRole(u, e.target.value)}>
                    {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </Field>
                <Field label="Verification">
                  <select className="badge" value={u.teacherVerificationTier} onChange={(e) => setTier(u, e.target.value)}>
                    {TIERS.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Field>
              </div>
            )}
          </div>
          <div className="wrap row" style={{ gap: 6 }}>
            <button className="badge badge-neutral" style={{ border: 'none' }} onClick={() => setEditingId(editingId === u.id ? null : u.id)}>{editingId === u.id ? 'Close' : 'Edit'}</button>
            <button className={`badge ${u.disabled ? 'badge-success' : 'badge-danger'}`} style={{ border: 'none' }} onClick={() => toggleSuspend(u)}>
              {u.disabled ? 'Reinstate' : 'Suspend'}
            </button>
            <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => deleteUser(u)}>Delete</button>
          </div>
        </Card>
      ))}
    </div>
  )
}

// ========================= SCHOOLS ==========================================

export function Schools({ schools, refresh }: { schools: School[]; refresh: () => void }) {
  const { data: joinApps, refresh: refreshApps } = useApiData(() => api.listJoinApplications(), [])
  const { data: claims, refresh: refreshClaims } = useApiData(() => api.listSchoolClaims(), [])
  const adminId = useAdminId()
  const [showCreate, setShowCreate] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState({ name: '', shortName: '', city: '', region: '', levels: '' })

  async function createSchool(e: React.FormEvent) {
    e.preventDefault()
    const res = await api.createSchool(adminId, { name: form.name, shortName: form.shortName, city: form.city, region: form.region, levels: form.levels.split(',').map((s) => s.trim()) as any })
    if (res.ok) { toast('School created', 'success'); setShowCreate(false); setForm({ name: '', shortName: '', city: '', region: '', levels: '' }); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function promote(s: School, tier: string) {
    const res = await api.promoteSchoolTier(s.id, tier as School['verificationTier'], adminId)
    if (res.ok) { toast('Tier updated', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function deleteSchool(s: School) {
    if (!confirm(`Delete ${s.name}? This cannot be undone.`)) return
    const res = await api.deleteSchool(s.id, adminId)
    if (res.ok) { toast('School deleted', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function saveEdit(s: School) {
    const res = await api.updateSchool(s.id, { name: form.name || s.name, shortName: form.shortName || s.shortName, city: form.city || s.city, region: form.region || s.region }, adminId)
    if (res.ok) { toast('School updated', 'success'); setEditingId(null); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function reviewApp(appId: string, accept: boolean) {
    const res = await api.reviewJoinApplication(appId, accept, adminId)
    if (res.ok) { toast(accept ? 'Accepted' : 'Rejected', 'success'); refreshApps() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function reviewClaim(claimId: string, accept: boolean) {
    const res = await api.reviewSchoolClaim(claimId, accept, adminId)
    if (res.ok) { toast(accept ? 'Approved' : 'Rejected', 'success'); refreshClaims() }
    else toast(res.error ?? 'Failed', 'error')
  }

  const pendingApps = (joinApps ?? []).filter((a) => a.status === 'pending')
  const pendingClaims = (claims ?? []).filter((c) => c.status === 'pending')

  return (
    <div>
      <div className="row" style={{ gap: 8, marginBottom: 12 }}>
        <Button variant="primary" size="sm" onClick={() => { setShowCreate(!showCreate); setEditingId(null) }}>{showCreate ? 'Cancel' : '+ Create School'}</Button>
      </div>

      {showCreate && (
        <Card style={{ marginBottom: 12 }}>
          <form onSubmit={createSchool} className="stack">
            <Field label="School Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></Field>
            <Field label="Short Name"><Input value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} /></Field>
            <Field label="City"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
            <Field label="Region"><Input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} /></Field>
            <Field label="Levels (comma-separated)"><Input value={form.levels} onChange={(e) => setForm({ ...form, levels: e.target.value })} placeholder="JHS, SHS" /></Field>
            <Button type="submit" full size="md">Create</Button>
          </form>
        </Card>
      )}

      {schools.map((s) => (
        <Card key={s.id} className="card-row" style={{ marginBottom: 8 }}>
          <span className="module-icon" style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}><Icon name="schools" size={18} /></span>
          <div className="card-body" style={{ flex: 1 }}>
            <div className="card-title">{s.name} {s.officialBadge && <span className="badge badge-success">official</span>}</div>
            <div className="card-sub">{s.levels.join(', ')} · {s.city}, {s.region} · admin: {s.adminUserId ?? 'none'}</div>
            {editingId === s.id && (
              <div style={{ marginTop: 8 }}>
                <Field label="Name"><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
                <Field label="Short Name"><Input value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} /></Field>
                <Field label="City"><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></Field>
                <Field label="Region"><Input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} /></Field>
                <div className="row" style={{ gap: 6 }}>
                  <Button variant="primary" size="sm" onClick={() => saveEdit(s)}>Save</Button>
                  <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>Cancel</Button>
                </div>
              </div>
            )}
          </div>
          <div className="wrap row" style={{ gap: 6 }}>
            <select className="badge" style={{ border: 'none' }} value={s.verificationTier} onChange={(e) => promote(s, e.target.value)}>
              {(['unverified', 'community', 'official'] as const).map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
            <button className="badge badge-neutral" style={{ border: 'none' }} onClick={() => { setEditingId(editingId === s.id ? null : s.id); setForm({ name: s.name, shortName: s.shortName ?? '', city: s.city ?? '', region: s.region ?? '', levels: '' }) }}>Edit</button>
            <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => deleteSchool(s)}>Delete</button>
          </div>
        </Card>
      ))}

      {pendingApps.length > 0 && (
        <>
          <div className="section-title">Pending Join Applications ({pendingApps.length})</div>
          {pendingApps.map((a) => {
            const school = schools.find((s) => s.id === a.schoolId)
            return (
              <Card key={a.id} className="card-row" style={{ marginBottom: 8 }}>
                <div className="card-body">
                  <div className="card-title">{school?.name ?? a.schoolId}</div>
                  <div className="card-sub">User: {a.userId} · {new Date(a.createdAt).toLocaleDateString()}</div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <Button variant="success" size="sm" onClick={() => reviewApp(a.id, true)}>Accept</Button>
                  <Button variant="ghost" size="sm" onClick={() => reviewApp(a.id, false)}>Reject</Button>
                </div>
              </Card>
            )
          })}
        </>
      )}

      {pendingClaims.length > 0 && (
        <>
          <div className="section-title">Pending School Claims ({pendingClaims.length})</div>
          {pendingClaims.map((c) => {
            const school = schools.find((s) => s.id === c.schoolId)
            return (
              <Card key={c.id} className="card-row" style={{ marginBottom: 8 }}>
                <div className="card-body">
                  <div className="card-title">{school?.name ?? c.schoolId}</div>
                  <div className="card-sub">Claimant: {c.claimantUserId} · Evidence: {c.evidenceType}</div>
                </div>
                <div className="row" style={{ gap: 6 }}>
                  <Button variant="success" size="sm" onClick={() => reviewClaim(c.id, true)}>Approve</Button>
                  <Button variant="ghost" size="sm" onClick={() => reviewClaim(c.id, false)}>Reject</Button>
                </div>
              </Card>
            )
          })}
        </>
      )}
    </div>
  )
}

// ========================= MODERATION =======================================

export function Moderation({ reports, refresh }: { reports: ReportItem[]; refresh: () => void }) {
  const adminId = useAdminId()
  async function act(id: string, action: 'resolve' | 'dismiss' | 'remove_content') {
    const res = await api.reviewReport(id, action, adminId)
    if (res.ok) { toast(`Report ${action}`, 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }
  const pending = reports.filter((r) => r.status === 'open')
  return (
    <div>
      {pending.length === 0 && <EmptyState icon="flag" title="Queue clear" body="No pending reports." />}
      {pending.map((r) => (
        <Card key={r.id} style={{ marginBottom: 8 }}>
          <div className="card-title">{r.targetType} · {r.targetId}</div>
          <p className="small" style={{ margin: '6px 0' }}>{r.reason}</p>
          <div className="row" style={{ gap: 8 }}>
            <Button variant="danger" size="sm" onClick={() => act(r.id, 'remove_content')}>Remove content</Button>
            <Button variant="secondary" size="sm" onClick={() => act(r.id, 'resolve')}>Resolve</Button>
            <Button variant="ghost" size="sm" onClick={() => act(r.id, 'dismiss')}>Dismiss</Button>
          </div>
        </Card>
      ))}
    </div>
  )
}

// ========================= PAYMENTS =========================================

export function Payments({ pool, users }: { pool?: PayoutPoolHealth; users: User[] }) {
  const { data: payouts, refresh } = useApiData(() => api.listPayoutRequests(), [])
  const adminId = useAdminId()
  async function approve(id: string, approve: boolean) {
    const res = await api.reviewPayoutRequest(id, approve, adminId)
    if (res.ok) { toast(approve ? 'Payout approved' : 'Payout rejected', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }
  return (
    <div>
      <Card style={{ marginBottom: 12 }}>
        <div className="row between">
          <div>
            <div className="small muted">Pool health</div>
            <strong>GH₵{(pool?.pendingCedis ?? 0).toFixed(2)} pending</strong>
          </div>
          <span className="badge badge-info">pool</span>
        </div>
      </Card>
      {(payouts ?? []).filter((p) => p.status === 'pending').map((p) => {
        const u = users.find((x) => x.id === p.userId)
        return (
          <Card key={p.id} className="card-row" style={{ marginBottom: 8 }}>
            <div className="card-body">
              <div className="card-title">GH₵{p.amountCedis} → {p.momoNumber} ({p.momoProvider})</div>
              <div className="card-sub">{u?.displayName ?? p.userId} · {new Date(p.createdAt).toLocaleDateString()}</div>
            </div>
            <div className="row" style={{ gap: 6 }}>
              <Button variant="success" size="sm" onClick={() => approve(p.id, true)}>Approve</Button>
              <Button variant="ghost" size="sm" onClick={() => approve(p.id, false)}>Reject</Button>
            </div>
          </Card>
        )
      })}
      {payouts && payouts.filter((p) => p.status === 'pending').length === 0 && <Card className="muted small" style={{ textAlign: 'center' }}>No pending payouts.</Card>}
    </div>
  )
}

// ========================= CONTENT ==========================================

export function Content() {
  const { data: reels, refresh: refreshReels } = useApiData(() => api.listReels({ includeAll: true }), [])
  const { data: qas, refresh: refreshQas } = useApiData(() => api.listQuestions({}), [])
  const { data: posts, refresh: refreshPosts } = useApiData(() => api.listPosts({ includeDrafts: true }), [])
  const { data: marketplace, refresh: refreshMarketplace } = useApiData(() => api.listMarketplace({ includeAll: true }), [])
  const adminId = useAdminId()
  const [reelFilter, setReelFilter] = useState<'all' | 'pending' | 'approved' | 'removed'>('all')
  const filteredReels = (reels ?? []).filter((r) => reelFilter === 'all' || r.moderationStatus === reelFilter)
  const pendingMarketplace = (marketplace ?? []).filter((m) => m.moderationStatus === 'pending')

  async function moderate(targetType: string, targetId: string, remove: boolean) {
    const res = await api.moderateContentAdmin(targetType, targetId, remove, adminId)
    if (res.ok) {
      toast(remove ? 'Content removed' : 'Content restored', 'success')
      if (targetType === 'reel') refreshReels()
      if (targetType === 'marketplace') refreshMarketplace()
      if (targetType === 'qa_question') refreshQas()
      if (targetType === 'long_form_post') refreshPosts()
    } else toast(res.error ?? 'Failed', 'error')
  }

  async function deleteQ(q: QaQuestion) {
    if (!confirm('Delete this question?')) return
    const res = await api.deleteQuestionAdmin(q.id, adminId)
    if (res.ok) { toast('Deleted', 'success'); refreshQas() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function deletePost(p: LongFormPost) {
    if (!confirm('Delete this post?')) return
    const res = await api.deletePostAdmin(p.id, adminId)
    if (res.ok) { toast('Deleted', 'success'); refreshPosts() }
    else toast(res.error ?? 'Failed', 'error')
  }

  function statusBadge(status: string) {
    if (status === 'approved' || status === 'published') return <span className="badge badge-success">{status}</span>
    if (status === 'pending') return <span className="badge badge-warn">pending</span>
    if (status === 'removed' || status === 'closed') return <span className="badge badge-danger">{status}</span>
    return <span className="badge badge-neutral">{status}</span>
  }

  return (
    <div>
      <div className="section-title">Reels</div>
      <div className="row" style={{ gap: 6, marginBottom: 10 }}>
        {(['all', 'pending', 'approved', 'removed'] as const).map((f) => (
          <button key={f} className={`badge ${reelFilter === f ? 'badge-info' : 'badge-neutral'}`} style={{ border: 'none' }} onClick={() => setReelFilter(f)}>{f}</button>
        ))}
      </div>
      {filteredReels.map((r) => (
        <Card key={r.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{r.title} {statusBadge(r.moderationStatus)}</div>
            <div className="card-sub">{r.subject} · {r.educationLevel}</div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            {r.moderationStatus !== 'removed' && <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => moderate('reel', r.id, true)}>Remove</button>}
            {r.moderationStatus === 'removed' && <button className="badge badge-success" style={{ border: 'none' }} onClick={() => moderate('reel', r.id, false)}>Restore</button>}
          </div>
        </Card>
      ))}
      {filteredReels.length === 0 && <Card className="muted small">No reels match the current filter.</Card>}

      <div className="section-title">Questions</div>
      {(qas ?? []).map((q) => (
        <Card key={q.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{q.title} {statusBadge(q.status)}</div>
            <div className="card-sub">{q.subject} · {q.educationLevel}</div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            {q.status !== 'closed' && <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => moderate('qa_question', q.id, true)}>Remove</button>}
            <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => deleteQ(q)}>Delete</button>
          </div>
        </Card>
      ))}

      <div className="section-title">Posts</div>
      {(posts ?? []).map((p) => (
        <Card key={p.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{p.title} {statusBadge(p.status)}</div>
            <div className="card-sub">{new Date(p.createdAt).toLocaleDateString()}</div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            {p.status === 'published' && <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => moderate('long_form_post', p.id, true)}>Remove</button>}
            {p.status === 'removed' && <button className="badge badge-success" style={{ border: 'none' }} onClick={() => moderate('long_form_post', p.id, false)}>Restore</button>}
            <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => deletePost(p)}>Delete</button>
          </div>
        </Card>
      ))}

      <div className="section-title">Marketplace — Pending ({pendingMarketplace.length})</div>
      {pendingMarketplace.map((m) => (
        <Card key={m.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{m.title} {statusBadge(m.moderationStatus)}</div>
            <div className="card-sub">GH₵{m.priceCedis} · {m.kind} · {m.sellerKind}</div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="badge badge-success" style={{ border: 'none' }} onClick={() => moderate('marketplace', m.id, false)}>Approve</button>
            <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => moderate('marketplace', m.id, true)}>Reject</button>
          </div>
        </Card>
      ))}
      {pendingMarketplace.length === 0 && <Card className="muted small">No pending marketplace items.</Card>}
    </div>
  )
}

// ========================= COMPETITIONS =====================================

export function Competitions({ comps, refresh }: { comps: Competition[]; refresh: () => void }) {
  const adminId = useAdminId()
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ title: '', mode: 'async' as 'async' | 'live', level: 'SHS' })

  async function create(e: React.FormEvent) {
    e.preventDefault()
    const res = await api.createCompetition(adminId, { ...form, status: 'draft', schools: [], questionBankTestIds: [], startAt: null, endAt: null } as any)
    if (res.ok) { toast('Competition created', 'success'); setShowCreate(false); setForm({ title: '', mode: 'async', level: 'SHS' }); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function remove(c: Competition) {
    if (!confirm(`Delete "${c.title}"?`)) return
    const res = await api.deleteCompetition(c.id, adminId)
    if (res.ok) { toast('Deleted', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  return (
    <div>
      <Button variant="primary" size="sm" onClick={() => setShowCreate(!showCreate)} style={{ marginBottom: 12 }}>{showCreate ? 'Cancel' : '+ Create Competition'}</Button>
      {showCreate && (
        <Card style={{ marginBottom: 12 }}>
          <form onSubmit={create} className="stack">
            <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
            <div className="row" style={{ gap: 8 }}>
              <Field label="Mode">
                <select className="badge" value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value as any })}>
                  <option value="async">Async</option><option value="live">Live</option>
                </select>
              </Field>
              <Field label="Level">
                <select className="badge" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                  <option value="JHS">JHS</option><option value="SHS">SHS</option><option value="UNIVERSITY">University</option>
                </select>
              </Field>
            </div>
            <Button type="submit" full size="md">Create</Button>
          </form>
        </Card>
      )}
      {comps.length === 0 && <EmptyState icon="trophy" title="No competitions" body="Create one above." />}
      {comps.map((c) => (
        <Card key={c.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{c.title}</div>
            <div className="card-sub">{c.mode} · {c.status} · {c.level} · {(c.schools ?? []).length} schools</div>
          </div>
          <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => remove(c)}>Delete</button>
        </Card>
      ))}
    </div>
  )
}

// ========================= NEWS =============================================

export function NewsAdmin({ news, refresh }: { news: NewsPost[]; refresh: () => void }) {
  const adminId = useAdminId()
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [category, setCategory] = useState<NewsPost['category']>('general')
  const [busy, setBusy] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editForm, setEditForm] = useState({ title: '', bodyMarkdown: '', category: '' as NewsPost['category'] })

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await api.createNews(adminId, { title, bodyMarkdown: body, category, isPinned: false })
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? 'Failed', 'error')
    toast('News published', 'success')
    setTitle(''); setBody(''); refresh()
  }

  async function saveEdit(id: string) {
    const res = await api.updateNews(id, { title: editForm.title, bodyMarkdown: editForm.bodyMarkdown, category: editForm.category }, adminId)
    if (res.ok) { toast('Updated', 'success'); setEditingId(null); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function togglePin(n: NewsPost) {
    const res = await api.updateNews(n.id, { isPinned: !n.isPinned }, adminId)
    if (res.ok) { toast(n.isPinned ? 'Unpinned' : 'Pinned', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function remove(n: NewsPost) {
    if (!confirm('Delete this news post?')) return
    const res = await api.deleteNews(n.id, adminId)
    if (res.ok) { toast('Deleted', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  return (
    <div>
      <form onSubmit={create} className="stack" style={{ marginBottom: 14 }}>
        <Card>
          <Field label="Headline"><Input value={title} onChange={(e) => setTitle(e.target.value)} required /></Field>
          <Field label="Category">
            <select className="badge" value={category} onChange={(e) => setCategory(e.target.value as NewsPost['category'])}>
              {(['exam_board', 'scholarship', 'competition', 'platform', 'general'] as const).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Body (markdown)"><Input value={body} onChange={(e) => setBody(e.target.value)} required /></Field>
        </Card>
        <Button type="submit" full size="md" disabled={busy}>{busy ? 'Publishing…' : 'Publish news'}</Button>
      </form>

      {news.map((n) => (
        <Card key={n.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body" style={{ flex: 1 }}>
            {editingId === n.id ? (
              <div>
                <Field label="Title"><Input value={editForm.title} onChange={(e) => setEditForm({ ...editForm, title: e.target.value })} /></Field>
                <Field label="Category">
                  <select className="badge" value={editForm.category} onChange={(e) => setEditForm({ ...editForm, category: e.target.value as any })}>
                    {(['exam_board', 'scholarship', 'competition', 'platform', 'general'] as const).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </Field>
                <Field label="Body"><Input value={editForm.bodyMarkdown} onChange={(e) => setEditForm({ ...editForm, bodyMarkdown: e.target.value })} /></Field>
                <div className="row" style={{ gap: 6 }}>
                  <Button variant="primary" size="sm" onClick={() => saveEdit(n.id)}>Save</Button>
                  <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <>
                <div className="card-title">{n.title} {n.isPinned && <span className="badge badge-info">pinned</span>}</div>
                <div className="card-sub">{n.category} · {new Date(n.createdAt).toLocaleDateString()}</div>
              </>
            )}
          </div>
          {editingId !== n.id && (
            <div className="row" style={{ gap: 6 }}>
              <button className="badge badge-neutral" style={{ border: 'none' }} onClick={() => { setEditingId(n.id); setEditForm({ title: n.title, bodyMarkdown: n.bodyMarkdown ?? '', category: n.category }) }}>Edit</button>
              <button className="badge badge-info" style={{ border: 'none' }} onClick={() => togglePin(n)}>{n.isPinned ? 'Unpin' : 'Pin'}</button>
              <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => remove(n)}>Delete</button>
            </div>
          )}
        </Card>
      ))}
    </div>
  )
}

// ========================= EVENTS ===========================================

export function Events({ refresh }: { refresh: () => void }) {
  const { data: events, refresh: refEvents } = useApiData(() => api.listEvents(), [])
  const adminId = useAdminId()
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', startsAt: '', endsAt: '', kind: 'deadline' })

  async function create(e: React.FormEvent) {
    e.preventDefault()
    const res = await api.createEvent(adminId, { ...form, startsAt: form.startsAt || undefined, endsAt: form.endsAt || undefined } as any)
    if (res.ok) { toast('Event created', 'success'); setShowCreate(false); setForm({ title: '', description: '', startsAt: '', endsAt: '', kind: 'deadline' }); refEvents() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function remove(ev: EventItem) {
    if (!confirm(`Delete "${ev.title}"?`)) return
    const res = await api.deleteEvent(ev.id, adminId)
    if (res.ok) { toast('Deleted', 'success'); refEvents() }
    else toast(res.error ?? 'Failed', 'error')
  }

  return (
    <div>
      <Button variant="primary" size="sm" onClick={() => setShowCreate(!showCreate)} style={{ marginBottom: 12 }}>{showCreate ? 'Cancel' : '+ Create Event'}</Button>
      {showCreate && (
        <Card style={{ marginBottom: 12 }}>
          <form onSubmit={create} className="stack">
            <Field label="Title"><Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required /></Field>
            <Field label="Description"><Input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
            <div className="row" style={{ gap: 8 }}>
              <Field label="Starts at"><Input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></Field>
              <Field label="Ends at"><Input type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></Field>
            </div>
            <Field label="Kind">
              <select className="badge" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
                <option value="deadline">Deadline</option><option value="exam">Exam</option><option value="live_class">Live class</option><option value="other">Other</option>
              </select>
            </Field>
            <Button type="submit" full size="md">Create</Button>
          </form>
        </Card>
      )}
      {(events ?? []).length === 0 && <EmptyState icon="news" title="No events" body="Create one above." />}
      {(events ?? []).map((ev) => (
        <Card key={ev.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{ev.title}</div>
            <div className="card-sub">{ev.kind} · {ev.startsAt ? new Date(ev.startsAt).toLocaleString() : 'TBA'}</div>
          </div>
          <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => remove(ev)}>Delete</button>
        </Card>
      ))}
    </div>
  )
}

// ========================= TESTS ============================================

export function Tests({ refresh }: { refresh: () => void }) {
  const { data: tests, refresh: refTests } = useApiData(() => api.listAllTests(), [])
  const adminId = useAdminId()

  async function review(id: string, approve: boolean) {
    const res = await api.reviewTest(id, approve, adminId)
    if (res.ok) { toast(approve ? 'Test approved' : 'Test rejected', 'success'); refTests() }
    else toast(res.error ?? 'Failed', 'error')
  }

  const pending = (tests ?? []).filter((t) => t.reviewStatus === 'pending_review')
  const reviewed = (tests ?? []).filter((t) => t.reviewStatus !== 'pending_review')

  return (
    <div>
      {pending.length > 0 && (
        <>
          <div className="section-title">Pending Review ({pending.length})</div>
          {pending.map((t) => (
            <Card key={t.id} className="card-row" style={{ marginBottom: 8 }}>
              <div className="card-body">
                <div className="card-title">{t.title}</div>
                <div className="card-sub">{t.examType} · {t.subject} · {t.educationLevel} · {t.questionCount} questions</div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                <Button variant="success" size="sm" onClick={() => review(t.id, true)}>Approve</Button>
                <Button variant="ghost" size="sm" onClick={() => review(t.id, false)}>Reject</Button>
              </div>
            </Card>
          ))}
        </>
      )}
      {reviewed.length > 0 && (
        <>
          <div className="section-title">Reviewed</div>
          {reviewed.map((t) => (
            <Card key={t.id} className="card-row" style={{ marginBottom: 8 }}>
              <div className="card-body">
                <div className="card-title">{t.title} <span className={`badge ${t.reviewStatus === 'approved' ? 'badge-success' : 'badge-danger'}`}>{t.reviewStatus}</span></div>
                <div className="card-sub">{t.examType} · {t.subject} · {t.educationLevel}</div>
              </div>
            </Card>
          ))}
        </>
      )}
      {(tests ?? []).length === 0 && <EmptyState icon="book" title="No tests" body="Tests created by users appear here for review." />}
    </div>
  )
}

// ========================= CLUBS ============================================

export function Clubs({ refresh }: { refresh: () => void }) {
  const { data: clubs, refresh: refClubs } = useApiData(() => api.listAllClubs(), [])
  const adminId = useAdminId()

  async function remove(c: Club) {
    if (!confirm(`Delete "${c.name}"?`)) return
    const res = await api.deleteClubAdmin(c.id, adminId)
    if (res.ok) { toast('Deleted', 'success'); refClubs() }
    else toast(res.error ?? 'Failed', 'error')
  }

  return (
    <div>
      {(clubs ?? []).length === 0 && <EmptyState icon="users" title="No clubs" body="Clubs created by users appear here." />}
      {(clubs ?? []).map((c) => (
        <Card key={c.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{c.name}</div>
            <div className="card-sub">{c.affiliationStatus} · creator: {c.creatorId} · {c.schoolId ?? 'community'}</div>
          </div>
          <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => remove(c)}>Delete</button>
        </Card>
      ))}
    </div>
  )
}

// ========================= ANALYTICS ========================================

export function Analytics({ analytics, loading }: { analytics?: AnalyticsSummary; loading: boolean }) {
  if (loading) return <Spinner />
  const a = analytics ?? ({} as AnalyticsSummary)
  return (
    <div>
      <Card style={{ marginBottom: 12 }}>
        <div className="row between">
          <div><div className="small muted">Active skuuldents</div><strong>{a.activeSkuuldents ?? 0}</strong></div>
          <div><div className="small muted">Total skuuldents</div><strong>{a.totalSkuuldents ?? 0}</strong></div>
          <div><div className="small muted">Moderation queue</div><strong>{a.contentModerationQueue ?? 0}</strong></div>
        </div>
      </Card>
      <Card style={{ marginBottom: 12 }}>
        <div className="row between">
          <div><div className="small muted">Revenue</div><strong>GH₵{(a.revenueCedis ?? 0).toFixed(0)}</strong></div>
          <div><div className="small muted">Subscription revenue</div><strong>GH₵{(a.subscriptionRevenueCedis ?? 0).toFixed(0)}</strong></div>
          <div><div className="small muted">Take rate</div><strong>GH₵{(a.takeRateCedis ?? 0).toFixed(0)}</strong></div>
        </div>
      </Card>
      <Card style={{ marginBottom: 12 }}>
        <div className="section-title" style={{ marginTop: 0 }}>Top schools</div>
        {(a.topSchools ?? []).map((s, i) => (
          <div key={s.schoolId} className="row between" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
            <span className="small">{i + 1}. {s.schoolName}</span><strong className="small">{s.score}</strong>
          </div>
        ))}
        {(!a.topSchools || a.topSchools.length === 0) && <div className="muted small">No data yet.</div>}
      </Card>
      <Card>
        <div className="section-title" style={{ marginTop: 0 }}>Top creators</div>
        {(a.topCreators ?? []).map((c, i) => (
          <div key={c.userId} className="row between" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
            <span className="small">{i + 1}. {c.displayName}</span><strong className="small">{c.score}</strong>
          </div>
        ))}
        {(!a.topCreators || a.topCreators.length === 0) && <div className="muted small">No data yet.</div>}
      </Card>
    </div>
  )
}

// ========================= AUDIT ============================================

export function Audit({ audits, refresh }: { audits: AdminAuditLog[]; refresh: () => void }) {
  const [filter, setFilter] = useState('')
  const filtered = filter ? audits.filter((a) => a.action.includes(filter)) : audits
  return (
    <div>
      <div className="row" style={{ gap: 8, marginBottom: 10 }}>
        <Input placeholder="Filter by action…" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ flex: 1 }} />
        <Button variant="secondary" size="sm" onClick={refresh}>Refresh</Button>
      </div>
      {filtered.slice(0, 100).map((a) => (
        <Card key={a.id} className="card-row" style={{ marginBottom: 6 }}>
          <div className="card-body">
            <div className="card-title">{a.action}</div>
            <div className="card-sub">{a.targetType ?? ''} {a.targetId ?? ''} · by {a.actorUserId} · {new Date(a.createdAt).toLocaleString()}</div>
          </div>
        </Card>
      ))}
      {filtered.length === 0 && <Card className="muted small">No audit entries match the filter.</Card>}
    </div>
  )
}

// ========================= SETTINGS =========================================

export function Settings({ weights, refresh }: { weights?: CreatorScoreWeights; refresh: () => void }) {
  const [local, setLocal] = useState<CreatorScoreWeights | undefined>(weights)
  const [busy, setBusy] = useState(false)
  const adminId = useAdminId()
  useEffect(() => { if (weights) setLocal(weights) }, [weights])

  async function save() {
    if (!local) return
    setBusy(true)
    const res = await api.setCreatorScoreWeights(local, adminId)
    setBusy(false)
    if (res.ok) { toast('Weights saved', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  const keys: string[] = weights ? Object.keys(weights) : []
  return (
    <div>
      <Card style={{ marginBottom: 12 }}>
        <div className="section-title" style={{ marginTop: 0 }}>Creator score weights</div>
        {keys.map((k) => (
          <div key={k} className="row between" style={{ padding: '8px 0', borderBottom: '1px solid var(--line)' }}>
            <span className="small">{k}</span>
            <input
              type="number" step="0.1" style={{ width: 80 }}
              value={local?.[k as keyof CreatorScoreWeights] ?? 0}
              onChange={(e) => setLocal({ ...(local as CreatorScoreWeights), [k as keyof CreatorScoreWeights]: Number(e.target.value) })}
            />
          </div>
        ))}
        <Button variant="primary" full size="md" onClick={save} disabled={busy || !local} style={{ marginTop: 10 }}>Save weights</Button>
      </Card>
      <Card className="muted small">Weights change the reels feed ranking and creator-fund payouts. Changes are audit-logged.</Card>
    </div>
  )
}
