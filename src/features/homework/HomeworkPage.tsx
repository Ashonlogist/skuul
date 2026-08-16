import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, Icon, EmptyState, SegmentedControl } from '../../components/ui'
import { api } from '../../lib/useData'
import { SUBJECTS } from '../../lib/ghana'

const FILTERS = ['all', 'unanswered', 'answered'] as const

export function HomeworkPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  const [subject, setSubject] = useState('')

  const status = filter === 'all' ? undefined : filter === 'unanswered' ? 'open' : 'answered'
  const { data, loading } = useApiData(() => api.listQuestions({ subject: subject || undefined, status }), [subject, status])
  const { data: mine } = useApiData(() => api.listMyQuestions(user?.id ?? ''), [user?.id])

  const subjects = SUBJECTS[user?.educationLevel ?? 'SHS'] ?? []

  return (
    <div className="page">
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 className="page-title" style={{ fontSize: 18 }}>{t('nav.homework')}</h2>
        <Link to="/homework/ask" className="btn btn-primary btn-sm"><Icon name="plus" size={16} /> {t('homework.ask')}</Link>
      </div>

      <SegmentedControl options={FILTERS.map((f) => ({ value: f, label: t(`homework.${f}`) }))} value={filter} onChange={setFilter} />

      <div className="wrap row" style={{ margin: '12px 0', gap: 6 }}>
        {['', ...subjects.slice(0, 8)].map((s) => (
          <button key={s || 'all'} className={`badge ${subject === s ? 'badge-info' : 'badge-neutral'}`} style={{ border: 'none' }} onClick={() => setSubject(s)}>
            {s || t('common.all')}
          </button>
        ))}
      </div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {data && data.length === 0 && (
        <EmptyState icon="homework" title={t('homework.none')} body={t('homework.askHint')} action={<Link to="/homework/ask" className="btn btn-primary btn-md">{t('homework.ask')}</Link>} />
      )}
      {data?.map((q) => (
        <Link key={q.id} to={`/homework/${q.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: q.status === 'open' ? 'var(--gold-soft)' : 'var(--green-soft)', color: q.status === 'open' ? 'var(--warn)' : 'var(--green)' }}>
              <Icon name="homework" size={20} />
            </span>
            <div className="card-body">
              <div className="card-title">{q.title}</div>
              <div className="card-sub">{q.subject} · {q.educationLevel}</div>
              <div className="meta" style={{ marginTop: 4 }}>
                <span className={`badge ${q.status === 'open' ? 'badge-warn' : 'badge-success'}`}>{q.status}</span>
                <span>{new Date(q.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          </Card>
        </Link>
      ))}

      {mine && mine.length > 0 && (
        <>
          <div className="section-title">{t('homework.myQuestions')}</div>
          {mine.map((q) => (
            <Link key={q.id} to={`/homework/${q.id}`} style={{ textDecoration: 'none' }}>
              <Card className="card-row" style={{ marginBottom: 10 }}>
                <div className="card-body">
                  <div className="card-title">{q.title}</div>
                  <div className="card-sub">{q.status}</div>
                </div>
              </Card>
            </Link>
          ))}
        </>
      )}
    </div>
  )
}
