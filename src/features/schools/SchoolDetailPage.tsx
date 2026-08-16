import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Icon, Input, Spinner, toast, Select } from '../../components/ui'
import { api } from '../../lib/useData'
import type { SchoolClaim } from '../../lib/types'
type SchoolClaimEvidence = SchoolClaim['evidenceType']

export function SchoolDetailPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const user = useAppStore((s) => s.user)

  const { data: school, loading } = useApiData(() => api.getSchool(id), [id])
  const { data: myApps, refresh } = useApiData(() => api.listMySchoolApplications(user?.id ?? ''), [user?.id])
  const { data: classrooms } = useApiData(() => api.listClassrooms({}), [])

  const [applyBusy, setApplyBusy] = useState(false)
  const [claimOpen, setClaimOpen] = useState(false)
  const [evidenceType, setEvidenceType] = useState<SchoolClaimEvidence>('official_email')
  const [proofNote, setProofNote] = useState('')

  if (loading) return <Spinner />
  if (!school) return <div className="page">School not found</div>

  const isMember = user?.schoolId === school.id
  const applied = (myApps ?? []).some((a) => a.schoolId === school.id)

  async function apply() {
    if (!user || !school) return
    setApplyBusy(true)
    const res = await api.applyToJoinSchool(user.id, school.id)
    setApplyBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast('Application sent to school admin', 'success')
    refresh()
  }

  async function claim(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !school) return
    const res = await api.requestSchoolClaim(user.id, school.id, evidenceType, proofNote)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast('School claim submitted for review', 'success')
    setClaimOpen(false)
  }

  return (
    <div className="page">
      <Link to="/schools" className="icon-btn" style={{ marginBottom: 10 }}><Icon name="back" size={20} /></Link>

      <Card style={{ background: 'linear-gradient(150deg, var(--blue-900), var(--blue-600))', color: '#fff', border: 'none', marginBottom: 12 }}>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>{school.name}</h2>
            <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, margin: '6px 0 0' }}>
              {school.city ?? ''}{school.region ? ` · ${school.region}` : ''} · {school.levels.join(', ')}
            </p>
          </div>
          {school.officialBadge && <span className="badge badge-gold">GES Official</span>}
        </div>
        {school.description && <p style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14, marginTop: 10 }}>{school.description}</p>}

        {isMember && <div className="badge badge-success" style={{ marginTop: 10 }}>✓ You belong to this school</div>}
        {!isMember && !applied && (
          <Button variant="success" full size="md" onClick={apply} disabled={applyBusy} style={{ marginTop: 12 }}>
            {applyBusy ? '…' : t('schools.applyToJoin')}
          </Button>
        )}
        {applied && !isMember && <div className="badge badge-warn" style={{ marginTop: 10 }}>Application pending review</div>}
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <div className="row between">
          <div>
            <div className="card-title">Verification</div>
            <div className="small muted">Tier: {school.verificationTier}</div>
          </div>
          <span className="badge badge-neutral">{school.merchEnabled ? 'Merch store open' : 'No merch store'}</span>
        </div>
        {user?.role === 'teacher' && user.id !== school.adminUserId && (
          <Button variant="secondary" size="sm" onClick={() => setClaimOpen(!claimOpen)} style={{ marginTop: 10 }}>
            Claim this school page
          </Button>
        )}
        {claimOpen && (
          <form onSubmit={claim} className="stack" style={{ marginTop: 10 }}>
            <Select label="Evidence type" value={evidenceType} onChange={(e) => setEvidenceType(e.target.value as SchoolClaimEvidence)}>
              <option value="official_email">Official school email</option>
              <option value="document">GES approval document</option>
              
              
            </Select>
            <Input label="Proof note" placeholder="e.g. headmaster@achimota.edu.gh" value={proofNote} onChange={(e) => setProofNote(e.target.value)} required />
            <Button type="submit" full size="md">Submit claim</Button>
          </form>
        )}
      </Card>

      <div className="section-title">{t('nav.classrooms')} at this school</div>
      {classrooms?.filter((c) => c.title.toLowerCase().includes(school.shortName?.toLowerCase() ?? '')).map((c) => (
        <Link key={c.id} to={`/classrooms/${c.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <div className="card-body">
              <div className="card-title">{c.title}</div>
              <div className="card-sub">{c.subject}</div>
            </div>
          </Card>
        </Link>
      ))}
      {classrooms && !classrooms.some((c) => c.title.toLowerCase().includes(school.shortName?.toLowerCase() ?? '')) && (
        <Card className="muted small" style={{ textAlign: 'center' }}>No public classrooms listed for this school yet.</Card>
      )}
    </div>
  )
}
