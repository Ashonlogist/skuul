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
  if (!school) return <div className="page animate-fade-in">{t('schools.notFound')}</div>

  const isMember = user?.schoolId === school.id
  const applied = (myApps ?? []).some((a) => a.schoolId === school.id)

  async function apply() {
    if (!user || !school) return
    setApplyBusy(true)
    const res = await api.applyToJoinSchool(user.id, school.id)
    setApplyBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast(t('schools.applicationSent'), 'success')
    refresh()
  }

  async function claim(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !school) return
    const res = await api.requestSchoolClaim(user.id, school.id, evidenceType, proofNote)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast(t('schools.claimSubmitted'), 'success')
    setClaimOpen(false)
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(135deg, var(--blue-700), var(--blue-500))', borderRadius: 14, padding: '20px 16px', marginBottom: 16, color: '#fff' }}>
        <div className="row" style={{ gap: 8, marginBottom: 12 }}>
          <Link to="/schools" className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)' }}>{school.name}</h2>
        </div>
        <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, margin: 0 }}>
          {school.city ?? ''}{school.region ? ` · ${school.region}` : ''} · {school.levels.join(', ')}
        </p>
      </div>

      <Card style={{ marginBottom: 12 }}>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            {school.officialBadge && <span className="badge badge-gold">{t('schools.gesOfficial')}</span>}
          </div>
        </div>
        {school.description && <p style={{ fontSize: 14, marginTop: 10 }}>{school.description}</p>}

        {isMember && <div className="badge badge-success" style={{ marginTop: 10 }}>✓ {t('schools.belongBadge')}</div>}
        {!isMember && !applied && (
          <Button variant="success" full size="md" onClick={apply} disabled={applyBusy} style={{ marginTop: 12 }}>
            {applyBusy ? '…' : t('schools.applyToJoin')}
          </Button>
        )}
        {applied && !isMember && <div className="badge badge-warn" style={{ marginTop: 10 }}>{t('schools.applicationPending')}</div>}
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <div className="row between">
          <div>
            <div className="card-title">{t('schools.verification')}</div>
            <div className="small muted">{t('schools.tier')}{school.verificationTier}</div>
          </div>
          <span className="badge badge-neutral">{school.merchEnabled ? t('schools.merchOpen') : t('schools.noMerch')}</span>
        </div>
        {user?.role === 'teacher' && user.id !== school.adminUserId && (
          <Button variant="secondary" size="sm" onClick={() => setClaimOpen(!claimOpen)} style={{ marginTop: 10 }}>
            {t('schools.claimButton')}
          </Button>
        )}
        {claimOpen && (
          <form onSubmit={claim} className="stack" style={{ marginTop: 10 }}>
            <Select label={t('schools.evidenceType')} value={evidenceType} onChange={(e) => setEvidenceType(e.target.value as SchoolClaimEvidence)}>
              <option value="official_email">{t('schools.evidenceOfficialEmail')}</option>
              <option value="document">{t('schools.evidenceDocument')}</option>
            </Select>
            <Input label={t('schools.proofNote')} placeholder="e.g. headmaster@achimota.edu.gh" value={proofNote} onChange={(e) => setProofNote(e.target.value)} required />
            <Button type="submit" full size="md">{t('schools.submitClaim')}</Button>
          </form>
        )}
      </Card>

      <div className="section-title">{t('schools.classroomsAtSchool')}</div>
      {classrooms?.filter((c) => c.title.toLowerCase().includes(school.shortName?.toLowerCase() ?? '')).map((c) => (
        <Link key={c.id} to={`/classrooms/${c.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: 'var(--blue-soft)', color: 'var(--blue-700)' }}><Icon name="classrooms" size={20} /></span>
            <div className="card-body">
              <div className="card-title">{c.title}</div>
              <div className="card-sub">{c.subject}</div>
            </div>
          </Card>
        </Link>
      ))}
      {classrooms && !classrooms.some((c) => c.title.toLowerCase().includes(school.shortName?.toLowerCase() ?? '')) && (
        <Card className="muted small" style={{ textAlign: 'center' }}>{t('schools.noClassrooms')}</Card>
      )}
    </div>
  )
}
