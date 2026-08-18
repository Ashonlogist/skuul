import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Button, Card, Icon, Input, SegmentedControl, toast, EmptyState, Spinner } from '../../components/ui'
import { api } from '../../lib/useData'
import type { User, School, ReportItem, AdminAuditLog, Competition, NewsPost } from '../../lib/types'
import type { AnalyticsSummary, PayoutPoolHealth, CreatorScoreWeights } from '../../lib/providers/types'
import type { IconName } from '../../components/ui'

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

export function Users({ users, refresh }: { users: User[]; refresh: () => void }) {
  const [q, setQ] = useState('')
  const [suspended, setSuspended] = useState<Set<string>>(new Set())
  const adminId = useAppStore((s) => s.adminSession)?.adminUserId ?? ''
  const filtered = users.filter((u) => (u.displayName + u.email).toLowerCase().includes(q.toLowerCase()))

  const isSuspended = (u: User) => suspended.has(u.id)

  async function toggleSuspend(u: User) {
    const res = await api.suspendUser(u.id, !isSuspended(u), adminId)
    if (res.ok) {
      setSuspended((s) => {
        const next = new Set(s)
        if (isSuspended(u)) next.delete(u.id)
        else next.add(u.id)
        return next
      })
      toast(!isSuspended(u) ? 'Suspended' : 'Reinstated', 'success')
    }
    else toast(res.error ?? 'Failed', 'error')
  }
  async function setTier(u: User, tier: string) {
    const res = await api.setUserVerification(u.id, { teacherVerificationTier: tier as User['teacherVerificationTier'] }, adminId)
    if (res.ok) { toast('Verification updated', 'success'); refresh() }
    else toast(res.error ?? 'Failed', 'error')
  }

  return (
    <div>
      <Input placeholder="Search by name or email…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />
      {filtered.map((u) => (
        <Card key={u.id} className="card-row" style={{ marginBottom: 8 }}>
          <Avatar name={u.displayName} size={36} />
          <div className="card-body">
            <div className="card-title">{u.displayName} {isSuspended(u) && <span className="badge badge-danger">suspended</span>}</div>
            <div className="card-sub">{u.email} · {u.role} · {u.educationLevel} · tier {u.teacherVerificationTier}</div>
          </div>
          <div className="wrap row" style={{ gap: 6 }}>
            {u.teacherVerificationTier === 'none' ? (
              <button className="badge badge-neutral" style={{ border: 'none' }} onClick={() => setTier(u, 'self')}>Verify self</button>
            ) : (
              <button className="badge badge-neutral" style={{ border: 'none' }} onClick={() => setTier(u, 'none')}>Revoke tier</button>
            )}
            <button className={`badge ${isSuspended(u) ? 'badge-success' : 'badge-danger'}`} style={{ border: 'none' }} onClick={() => toggleSuspend(u)}>
              {isSuspended(u) ? 'Reinstate' : 'Suspend'}
            </button>
          </div>
        </Card>
      ))}
    </div>
  )
}

function getAdminId(s: any) { return s?.adminUserId ?? '' }

export function Schools({ schools }: { schools: School[] }) {
  const { data: joinApps, refresh: refreshApps } = useApiData(() => api.listJoinApplications(), [])
  const { data: claims, refresh: refreshClaims } = useApiData(() => api.listSchoolClaims(), [])
  const adminId = useAppStore((s) => s.adminSession)?.adminUserId ?? ''

  async function promote(s: School, tier: string) {
    const res = await api.promoteSchoolTier(s.id, tier as School['verificationTier'], adminId)
    if (res.ok) toast('School tier updated', 'success')
    else toast(res.error ?? 'Failed', 'error')
  }

  async function reviewApp(appId: string, accept: boolean) {
    const res = await api.reviewJoinApplication(appId, accept, adminId)
    if (res.ok) { toast(accept ? 'Application accepted' : 'Application rejected', 'success'); refreshApps() }
    else toast(res.error ?? 'Failed', 'error')
  }

  async function reviewClaim(claimId: string, accept: boolean) {
    const res = await api.reviewSchoolClaim(claimId, accept, adminId)
    if (res.ok) { toast(accept ? 'Claim approved' : 'Claim rejected', 'success'); refreshClaims() }
    else toast(res.error ?? 'Failed', 'error')
  }

  const pendingApps = (joinApps ?? []).filter((a) => a.status === 'pending')
  const pendingClaims = (claims ?? []).filter((c) => c.status === 'pending')

  return (
    <div>
      {schools.map((s) => (
        <Card key={s.id} className="card-row" style={{ marginBottom: 8 }}>
          <span className="module-icon" style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}><Icon name="schools" size={18} /></span>
          <div className="card-body">
            <div className="card-title">{s.name} {s.officialBadge && <span className="badge badge-success">official</span>}</div>
            <div className="card-sub">{s.levels.join(', ')} · admin: {s.adminUserId ?? 'none'}</div>
          </div>
          <select className="badge" style={{ border: 'none' }} value={s.verificationTier} onChange={(e) => promote(s, e.target.value)}>
            {(['unverified', 'community', 'official'] as const).map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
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

      {pendingApps.length === 0 && pendingClaims.length === 0 && (
        <Card className="muted small" style={{ textAlign: 'center', marginTop: 10 }}>No pending join applications or school claims.</Card>
      )}
    </div>
  )
}

export function Moderation({ reports, refresh }: { reports: ReportItem[]; refresh: () => void }) {
  const adminId = useAppStore((s) => s.adminSession)?.adminUserId ?? ''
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

export function Payments({ pool, users }: { pool?: PayoutPoolHealth; users: User[] }) {
  const { data: payouts, refresh } = useApiData(() => api.listPayoutRequests(), [])
  const adminId = useAppStore((s) => s.adminSession)?.adminUserId ?? ''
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

export function Content() {
  const { data: reels, refresh: refreshReels } = useApiData(() => api.listReels({ includeAll: true }), [])
  const { data: qas } = useApiData(() => api.listQuestions({}), [])
  const { data: posts } = useApiData(() => api.listPosts({}), [])
  const { data: marketplace, refresh: refreshMarketplace } = useApiData(() => api.listMarketplace({ includeAll: true }), [])
  const adminId = useAppStore((s) => s.adminSession)?.adminUserId ?? ''

  const [reelFilter, setReelFilter] = useState<'all' | 'pending' | 'approved' | 'removed'>('all')
  const filteredReels = (reels ?? []).filter((r) => reelFilter === 'all' || r.moderationStatus === reelFilter)

  const pendingMarketplace = (marketplace ?? []).filter((m) => m.moderationStatus === 'pending')

  async function moderate(targetType: string, targetId: string, remove: boolean) {
    const res = await api.moderateContent(targetType, targetId, remove, adminId)
    if (res.ok) {
      toast(remove ? 'Content removed' : 'Content restored', 'success')
      if (targetType === 'reel') refreshReels()
      if (targetType === 'marketplace') refreshMarketplace()
    }
    else toast(res.error ?? 'Failed', 'error')
  }

  function statusBadge(status: string) {
    if (status === 'approved') return <span className="badge badge-success">approved</span>
    if (status === 'pending') return <span className="badge badge-warn">pending</span>
    if (status === 'removed') return <span className="badge badge-danger">removed</span>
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
            {r.moderationStatus !== 'removed' && (
              <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => moderate('reel', r.id, true)}>Remove</button>
            )}
            {r.moderationStatus === 'removed' && (
              <button className="badge badge-success" style={{ border: 'none' }} onClick={() => moderate('reel', r.id, false)}>Restore</button>
            )}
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
          <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => moderate('qa_question', q.id, true)}>Remove</button>
        </Card>
      ))}

      <div className="section-title">Posts</div>
      {(posts ?? []).map((p) => (
        <Card key={p.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{p.title} {statusBadge(p.status)}</div>
            <div className="card-sub">{new Date(p.createdAt).toLocaleDateString()}</div>
          </div>
          <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => moderate('long_form_post', p.id, true)}>Remove</button>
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

export function Competitions({ comps }: { comps: Competition[] }) {
  return (
    <div>
      {comps.length === 0 && <EmptyState icon="trophy" title="No competitions" body="Create competitions from the admin panel or API." />}
      {comps.map((c) => (
        <Card key={c.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{c.title}</div>
            <div className="card-sub">{c.mode} · {c.status} · {c.schools.length} schools</div>
          </div>
          <span className="badge badge-neutral">{c.level}</span>
        </Card>
      ))}
    </div>
  )
}

export function NewsAdmin({ news, refresh }: { news: NewsPost[]; refresh: () => void }) {
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [category, setCategory] = useState<NewsPost['category']>('general')
  const [busy, setBusy] = useState(false)
  const adminId = useAppStore((s) => s.adminSession)?.adminUserId ?? ''

  async function create(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await api.createNews(adminId, { title, bodyMarkdown: body, category, isPinned: false })
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? 'Failed', 'error')
    toast('News published', 'success')
    setTitle(''); setBody(''); refresh()
  }

  return (
    <div>
      <form onSubmit={create} className="stack" style={{ marginBottom: 14 }}>
        <Card>
          <Input label="Headline" value={title} onChange={(e) => setTitle(e.target.value)} required />
          <div className="row" style={{ gap: 8 }}>
            <select className="badge" style={{ border: 'none' }} value={category} onChange={(e) => setCategory(e.target.value as NewsPost['category'])}>
              {(['exam_board', 'scholarship', 'competition', 'platform', 'general'] as const).map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <Input label="Body (markdown)" value={body} onChange={(e) => setBody(e.target.value)} required />
        </Card>
        <Button type="submit" full size="md" disabled={busy}>Publish news</Button>
      </form>
      {news.map((n) => (
        <Card key={n.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{n.title}</div>
            <div className="card-sub">{n.category} · {n.isPinned && 'pinned'}</div>
          </div>
        </Card>
      ))}
    </div>
  )
}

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
      </Card>
      <Card>
        <div className="section-title" style={{ marginTop: 0 }}>Top creators</div>
        {(a.topCreators ?? []).map((c, i) => (
          <div key={c.userId} className="row between" style={{ padding: '6px 0', borderBottom: '1px solid var(--line)' }}>
            <span className="small">{i + 1}. {c.displayName}</span><strong className="small">{c.score}</strong>
          </div>
        ))}
      </Card>
      <Card className="muted small" style={{ marginTop: 12 }}>Creator scoring and payout allocation are computed by the creator-score Edge Function.</Card>
    </div>
  )
}

export function Audit({ audits, refresh }: { audits: AdminAuditLog[]; refresh: () => void }) {
  return (
    <div>
      <Button variant="secondary" size="sm" onClick={refresh} style={{ marginBottom: 10 }}>Refresh</Button>
      {audits.slice(0, 50).map((a) => (
        <Card key={a.id} className="card-row" style={{ marginBottom: 6 }}>
          <div className="card-body">
            <div className="card-title">{a.action}</div>
            <div className="card-sub">{a.targetType ?? ''} {a.targetId ?? ''} · by {a.actorUserId} · {new Date(a.createdAt).toLocaleString()}</div>
          </div>
        </Card>
      ))}
    </div>
  )
}

export function Settings({ weights, refresh }: { weights?: CreatorScoreWeights; refresh: () => void }) {
  const [local, setLocal] = useState<CreatorScoreWeights | undefined>(weights)
  const [busy, setBusy] = useState(false)
  const adminId = useAppStore((s) => s.adminSession)?.adminUserId ?? ''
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
