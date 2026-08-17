import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Card, Input, Select, Textarea, toast } from '../../components/ui'
import { AuthLayout } from '../../components/layouts/AuthLayout'
import { useApi, useAppStore } from '../../context/store'
import { GHANA_SCHOOLS, GHANA_REGIONS, SUBJECTS, UNIVERSITY_PROGRAMS, SHS_TRACKS } from '../../lib/ghana'
import type { EducationLevel } from '../../lib/types'

const STEPS = ['level', 'school', 'program', 'consent', 'done']

export function OnboardingPage() {
  const { t } = useTranslation()
  const api = useApi()
  const navigate = useNavigate()
  const user = useAppStore((s) => s.user)
  const setUser = useAppStore((s) => s.setUser)

  const [step, setStep] = useState(0)
  const [level, setLevel] = useState<EducationLevel>('SHS')
  const [schoolId, setSchoolId] = useState('')
  const [schoolOther, setSchoolOther] = useState('')
  const [program, setProgram] = useState('')
  const [dob, setDob] = useState('')
  const [gName, setGName] = useState('')
  const [gPhone, setGPhone] = useState('')
  const [busy, setBusy] = useState(false)

  const [dbSchools, setDbSchools] = useState<Record<string, string>>({})
  useEffect(() => {
    api.listSchools().then((res) => {
      if (res.ok && res.data) {
        const map: Record<string, string> = {}
        for (const s of res.data) map[s.name] = s.id
        setDbSchools(map)
      }
    })
  }, [])

  const schools = useMemo(
    () => GHANA_SCHOOLS.filter((s) => s.levels.includes(level)),
    [level],
  )

  async function finish() {
    if (!user) return
    setBusy(true)
    const res = await api.completeEducationProfile(user.id, {
      educationLevel: level,
      schoolId: schoolId ? (dbSchools[schoolId] || undefined) : undefined,
      schoolName: schoolId ? schoolId : schoolOther || undefined,
      program: program || undefined,
      dob: dob || undefined,
      guardian: gName && gPhone ? { name: gName, phone: gPhone } : undefined,
    })
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? 'Something went wrong', 'error')
    setUser(res.data)
    if (res.data.requiresGuardian && res.data.guardianConsentStatus === 'pending') {
      toast(t('onboarding.consentPending'), 'info')
      setStep(4)
      return
    }
    toast(t('common.welcome'), 'success')
    navigate('/home')
  }

  async function submitConsent() {
    if (!user) return
    setBusy(true)
    const res = await api.submitGuardianConsent(user.id, gName, gPhone)
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? 'Something went wrong', 'error')
    setUser(res.data)
    toast(t('onboarding.consentSent'), 'success')
    setStep(4)
  }

  const waitingConsent = user?.requiresGuardian && user.guardianConsentStatus === 'pending'

  return (
    <AuthLayout title={t('onboarding.step') + ` ${step + 1}/5`} subtitle={t('onboarding.subtitle')}>
      <div className="page animate-fade-in" style={{ paddingTop: 18 }}>
        <div style={{ background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))', color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14 }}>
          <h2 style={{ fontSize: '1.25rem', fontFamily: 'var(--font-display)', margin: 0 }}>{t('onboarding.step')} {step + 1}/5</h2>
          <p style={{ margin: '4px 0 0', opacity: 0.85, fontSize: '0.875rem' }}>{t('onboarding.subtitle')}</p>
        </div>

        <div className="progress-track" style={{ marginBottom: 18 }}>
          <div className="progress-fill progress-primary" style={{ width: `${((step + 1) / 5) * 100}%` }} />
        </div>

        {step === 0 && (
          <div className="stack">
            <Card>
              <div className="section-title" style={{ marginTop: 0 }}>{t('onboarding.level')}</div>
              {(['JHS', 'SHS', 'UNIVERSITY', 'OTHER'] as EducationLevel[]).map((l) => (
                <button key={l} className={`segmented-btn ${level === l ? 'segmented-active' : ''}`} style={{ display: 'block', width: '100%', textAlign: 'left', border: level === l ? '1.5px solid var(--blue-700)' : '1.5px solid var(--line)', borderRadius: 12, padding: '14px 16px', marginBottom: 8 }} onClick={() => setLevel(l)}>
                  {l}
                </button>
              ))}
              <Input label={t('onboarding.dob')} type="date" value={dob} onChange={(e) => setDob(e.target.value)} hint={t('onboarding.dobHint')} />
            </Card>
            <Button full size="lg" onClick={() => setStep(1)}>{t('common.continue')}</Button>
          </div>
        )}

        {step === 1 && (
          <div className="stack">
            <Card>
              <div className="section-title" style={{ marginTop: 0 }}>{t('onboarding.school')}</div>
              <select className="field-input" value={schoolId} onChange={(e) => { setSchoolId(e.target.value); setSchoolOther('') }}>
                <option value="">{t('onboarding.schoolOther')}</option>
                {schools.map((s) => (
                  <option key={s.name} value={s.name}>{s.name} — {s.city}, {s.region}</option>
                ))}
              </select>
              {!schoolId && (
                <div style={{ marginTop: 10 }}>
                  <Input label={t('onboarding.schoolOtherName')} value={schoolOther} onChange={(e) => setSchoolOther(e.target.value)} />
                </div>
              )}
            </Card>
            <Button full size="lg" onClick={() => setStep(2)}>{t('common.continue')}</Button>
          </div>
        )}

        {step === 2 && (
          <div className="stack">
            <Card>
              <div className="section-title" style={{ marginTop: 0 }}>{t('onboarding.program')}</div>
              {level === 'UNIVERSITY' && (
                <Select value={program} onChange={(e) => setProgram(e.target.value)}>
                  <option value="">{t('common.select')}…</option>
                  {UNIVERSITY_PROGRAMS.map((p) => <option key={p}>{p}</option>)}
                </Select>
              )}
              {level === 'SHS' && (
                <Select value={program} onChange={(e) => setProgram(e.target.value)}>
                  <option value="">{t('common.select')}…</option>
                  {SHS_TRACKS.map((p) => <option key={p}>{p}</option>)}
                </Select>
              )}
              {level === 'JHS' && (
                <div className="meta">JHS core subjects apply automatically.</div>
              )}
              <div className="section-title" style={{ marginTop: 14 }}>{t('onboarding.level')}</div>
              <div className="wrap row">
                {(SUBJECTS[level] ?? SUBJECTS.OTHER).slice(0, 6).map((s) => <Badge key={s}>{s}</Badge>)}
              </div>
            </Card>
            <Button full size="lg" onClick={() => setStep(3)}>{t('common.continue')}</Button>
          </div>
        )}

        {step === 3 && (
          <div className="stack">
            <Card>
              <div className="section-title" style={{ marginTop: 0 }}>{t('onboarding.consent')}</div>
              {!waitingConsent ? (
                <>
                  <p>{t('onboarding.consentBody')}</p>
                  <Input label={t('onboarding.guardianName')} value={gName} onChange={(e) => setGName(e.target.value)} required={Boolean(user?.requiresGuardian)} />
                  <Input label={t('onboarding.guardianPhone')} type="tel" value={gPhone} onChange={(e) => setGPhone(e.target.value)} required={Boolean(user?.requiresGuardian)} />
                </>
              ) : (
                <p>{t('onboarding.consentPending')}</p>
              )}
            </Card>
            {!waitingConsent ? (
              <Button full size="lg" disabled={busy} onClick={finish}>{busy ? t('common.loading') : t('common.submit')}</Button>
            ) : (
              <Button full size="lg" disabled={busy} onClick={submitConsent}>{busy ? t('common.loading') : t('onboarding.sendConsent')}</Button>
            )}
            <button className="btn btn-ghost" onClick={() => setStep(Math.max(0, step - 1))}>{t('common.back')}</button>
          </div>
        )}

        {step === 4 && (
          <div className="empty-state">
            <span className="empty-icon">✓</span>
            <h3>{waitingConsent ? t('onboarding.consentPending') : t('onboarding.done')}</h3>
            <p>{waitingConsent ? t('onboarding.consentPendingBody') : t('onboarding.doneBody')}</p>
            {waitingConsent ? (
              <Button variant="secondary" full onClick={() => navigate('/home')}>{t('common.continue')}</Button>
            ) : (
              <Button full onClick={() => navigate('/home')}>{t('common.continue')}</Button>
            )}
          </div>
        )}
      </div>
    </AuthLayout>
  )
}

function Badge({ children }: { children: React.ReactNode }) {
  return <span className="badge badge-neutral">{children}</span>
}

export { GHANA_REGIONS }
