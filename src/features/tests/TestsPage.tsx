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
    <div className="page">
      <h2 className="page-title" style={{ fontSize: 18, marginBottom: 12 }}>{t('nav.tests')}</h2>

      <SegmentedControl options={EXAM_FILTERS.map((e) => ({ value: e, label: e === 'ALL' ? 'All' : e }))} value={exam} onChange={setExam} />
      <div className="wrap row" style={{ margin: '12px 0', gap: 6 }}>
        {(['JHS', 'SHS', 'UNIVERSITY'] as EducationLevel[]).map((l) => (
          <button key={l} className={`badge ${level === l ? 'badge-info' : 'badge-neutral'}`} style={{ border: 'none' }} onClick={() => setLevel(l)}>{l}</button>
        ))}
      </div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {tests && tests.length === 0 && <EmptyState icon="tests" title="No tests here" body="Practise BECE, WASSCE and Nov/Dec GCE past questions." />}
      {tests?.map((test) => (
        <Link key={test.id} to={`/tests/${test.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}><Icon name="tests" size={20} /></span>
            <div className="card-body">
              <div className="card-title">{test.title}</div>
              <div className="meta" style={{ marginTop: 4 }}>
                <span className="badge badge-neutral">{test.examType}</span>
                <span>{test.questionCount} questions · {test.durationMinutes} min</span>
                {test.reviewStatus === 'approved' && <span className="badge badge-success">approved</span>}
                {completed.has(test.id) && <span className="badge badge-gold">✓ done</span>}
              </div>
            </div>
            <Icon name="chevron" size={18} className="faint" />
          </Card>
        </Link>
      ))}
    </div>
  )
}
