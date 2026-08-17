import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Card, Input, Textarea, Select, toast, Icon } from '../../components/ui'
import { AuthLayout } from '../../components/layouts/AuthLayout'
import { useApi, useAppStore } from '../../context/store'
import { GHANA_SCHOOLS } from '../../lib/ghana'

export function TeachApplyPage() {
  const { t } = useTranslation()
  const api = useApi()
  const navigate = useNavigate()
  const user = useAppStore((s) => s.user)
  const setUser = useAppStore((s) => s.setUser)

  const [schoolName, setSchoolName] = useState('')
  const [statement, setStatement] = useState('')
  const [busy, setBusy] = useState(false)

  if (!user) return null

  const isTeacher = user.teacherVerificationTier !== 'none'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    setBusy(true)
    const res = await api.submitTeacherVerification(user.id, {
      statement,
      schoolName: schoolName || undefined,
    })
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? t('teacher.submissionFailed'), 'error')
    setUser(res.data)
    toast(t('teach.applied'), 'success')
    navigate('/profile')
  }

  return (
    <AuthLayout title={t('teach.title')} subtitle={t('teach.subtitle')}>
      <div className="page animate-fade-in" style={{ paddingTop: 18 }}>
        {isTeacher ? (
          <div className="empty-state">
            <span className="empty-icon"><span style={{ fontSize: 34 }}>🪔</span></span>
            <h3>{t('teach.applied')}</h3>
            <p>You are now a verified teacher on Skuuldent.</p>
            <div className="badge badge-warn">{t('teach.payoutLimit')}: GH₵200</div>
            <Button full onClick={() => navigate('/profile')} style={{ marginTop: 18 }}>{t('common.continue')}</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="stack">
            <Card>
              <div className="section-title" style={{ marginTop: 0 }}>{t('onboarding.school')}</div>
              <Select value={schoolName} onChange={(e) => setSchoolName(e.target.value)}>
                <option value="">{t('teach.schoolOptional')}</option>
                {GHANA_SCHOOLS.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
              </Select>
            </Card>
            <Card>
              <Textarea label={t('teach.statement')} value={statement} onChange={(e) => setStatement(e.target.value)} placeholder={t('teach.statementHint')} rows={5} required />
            </Card>
            <Card className="small muted">
              <p>{t('teach.payoutLimit')}: GH₵200</p>
              <p className="small faint">You can start creating courses and earning immediately.</p>
            </Card>
            <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('teach.apply')}</Button>
          </form>
        )}
      </div>
    </AuthLayout>
  )
}
