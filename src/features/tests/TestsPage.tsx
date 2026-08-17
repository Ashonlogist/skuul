import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, Icon, EmptyState, SegmentedControl } from '../../components/ui'
import { api } from '../../lib/useData'
import type { ExamType, EducationLevel } from '../../lib/types'

const EXAM_FILTERS: (ExamType | 'ALL')[] = ['ALL', 'BECE', 'WASSCE', 'NOV_DEC_GCE', 'GENERAL']

export function TestsPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const [exam, setExam] = useState<(ExamType | 'ALL')>('ALL')
  const [level, setLevel] = useState<EducationLevel>(user?.educationLevel ?? 'SHS')

  const { data: tests, loading } = useApiData(
    () => api.listTests({ examType: exam === 'ALL' ? undefined : exam, level }),
    [exam, level],
  )
  const { data: attempts } = useApiData(() => api.listAttempts(user?.id ?? ''), [user?.id])

  const completed = useMemo(() => new Set((attempts ?? []).filter((a) => a.submittedAt).map((a) => a.testId)), [attempts])

  return (
    <div className="page animate-fade-in">
      <div style={{
        background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))',
        color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="module-icon" style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}><Icon name="tests" size={20} /></span>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>{t('nav.tests')}</h1>
            <p style={{ margin: 0, fontSize: '0.8125rem', color: 'rgba(255,255,255,0.8)' }}>{level}</p>
          </div>
        </div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 14 }}>
        <div className="stat-tile">
          <div className="num">{tests?.length ?? 0}</div>
          <div className="lbl">{t('tests.totalTests')}</div>
        </div>
        <div className="stat-tile">
          <div className="num">{completed.size}</div>
          <div className="lbl">{t('tests.done')}</div>
        </div>
      </div>

      <SegmentedControl options={EXAM_FILTERS.map((e) => ({ value: e, label: e === 'ALL' ? t('common.all') : e }))} value={exam} onChange={setExam} />
      <div className="wrap row" style={{ margin: '12px 0', gap: 6 }}>
        {(['JHS', 'SHS', 'UNIVERSITY'] as EducationLevel[]).map((l) => (
          <button key={l} className={`badge ${level === l ? 'badge-info' : 'badge-neutral'}`} style={{ border: 'none' }} onClick={() => setLevel(l)}>{l}</button>
        ))}
      </div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {tests && tests.length === 0 && <EmptyState icon="tests" title={t('tests.emptyTitle')} body={t('tests.emptyBody')} />}
      <div className="grid-cards-3">
        {tests?.map((test) => (
          <Link key={test.id} to={`/tests/${test.id}`} style={{ textDecoration: 'none' }}>
            <Card className="card-tappable">
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <span className="module-icon" style={{ background: 'var(--orange-soft)', color: 'var(--orange)', flexShrink: 0 }}><Icon name="tests" size={20} /></span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="card-title">{test.title}</div>
                  <div className="meta" style={{ marginTop: 4 }}>
                    <span className="badge badge-neutral">{test.examType}</span>
                    <span>{test.questionCount} questions · {test.durationMinutes} min</span>
                    {test.reviewStatus === 'approved' && <span className="badge badge-success">{t('tests.approved')}</span>}
                    {completed.has(test.id) && <span className="badge badge-gold">✓ {t('tests.done')}</span>}
                  </div>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  )
}
