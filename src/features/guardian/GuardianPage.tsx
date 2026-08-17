import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Icon, Input, toast, Spinner } from '../../components/ui'
import { api } from '../../lib/useData'

export function GuardianPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const navigate = useNavigate()
  const [name, setName] = useState(user?.guardian?.name ?? '')
  const [phone, setPhone] = useState(user?.guardian?.phone ?? '')
  const [busy, setBusy] = useState(false)

  const { data: grades, loading: gradesLoading } = useApiData(() => api.listGrades(user?.id ?? ''), [user?.id])
  const { data: gpa } = useApiData(() => api.listGpaSummaries(user?.id ?? ''), [user?.id])

  if (!user) return null

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    setBusy(true)
    const res = await api.submitGuardianConsent(user.id, name, phone)
    setBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast(t('onboarding.consentSent'), 'success')
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(135deg, var(--teal-soft), var(--teal))', color: '#fff', borderRadius: 14, padding: '20px 16px', marginBottom: 16 }}>
        <div className="row" style={{ gap: 8, marginBottom: 10 }}>
          <button className="icon-btn" style={{ color: '#fff' }} onClick={() => navigate(-1)}><Icon name="back" size={20} /></button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="module-icon" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}><Icon name="guardian" size={20} /></span>
          <h2 className="page-title" style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)' }}>{t('nav.guardian')}</h2>
        </div>
      </div>

      <Card style={{ marginBottom: 12 }}>
        <div className="row between">
          <div>
            <div className="small faint">{t('guardian.consentStatus')}</div>
            <span className={`badge ${user.guardianConsentStatus === 'granted' ? 'badge-success' : user.guardianConsentStatus === 'pending' ? 'badge-warn' : 'badge-neutral'}`}>
              {user.guardianConsentStatus}
            </span>
          </div>
          {user.guardian && <div className="small" style={{ textAlign: 'right' }}>{user.guardian.name}<br />{user.guardian.phone}</div>}
        </div>
      </Card>

      <div className="section-title">{t('guardian.progress')}</div>
      {gradesLoading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {gpa && gpa.length > 0 && gpa.map((g) => (
        <Card key={g.id} className="card-row" style={{ marginBottom: 8 }}>
          <div className="card-body">
            <div className="card-title">{g.academicYearId}</div>
            <div className="card-sub">{g.gpa != null ? `GPA ${g.gpa.toFixed(2)}` : `${g.aggregate ?? '—'} aggregate`}</div>
          </div>
        </Card>
      ))}
      {grades && grades.length > 0 && (
        <Card style={{ padding: 0 }}>
          {grades.slice(0, 8).map((g) => (
            <div key={g.id} className="row between" style={{ padding: '12px 16px', borderTop: '1px solid var(--line)' }}>
              <span className="small">{g.courseName}</span>
              <strong className="small">{g.score}</strong>
            </div>
          ))}
        </Card>
      )}

      <form onSubmit={submit} className="stack" style={{ marginTop: 16 }}>
        <Card>
          <div className="section-title" style={{ marginTop: 0 }}>{t('onboarding.guardianName')}</div>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={t('guardian.namePlaceholder')} required />
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('guardian.phonePlaceholder')} required />
        </Card>
        <Button type="submit" full size="md" disabled={busy}>{busy ? '…' : t('onboarding.consentSent')}</Button>
      </form>
    </div>
  )
}
