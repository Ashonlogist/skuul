import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, Icon, EmptyState, SegmentedControl, toast } from '../../components/ui'
import { api } from '../../lib/useData'
import { SUBJECTS } from '../../lib/ghana'

const FILTERS = ['all', 'unanswered', 'answered'] as const

export function HomeworkPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('all')
  const [subject, setSubject] = useState('')

  const status = filter === 'all' ? undefined : filter === 'unanswered' ? 'open' : 'answered'
  const { data, loading, refresh } = useApiData(() => api.listQuestions({ subject: subject || undefined, status }), [subject, status])
  const { data: mine } = useApiData(() => api.listMyQuestions(user?.id ?? ''), [user?.id])

  const subjects = SUBJECTS[user?.educationLevel ?? 'SHS'] ?? []

  async function deleteQuestion(questionId: string) {
    if (!user) return
    if (!window.confirm('Delete this question?')) return
    const res = await api.deleteQuestion(user.id, questionId)
    if (res.ok) { toast('Question deleted', 'success'); refresh() }
    else toast(res.error ?? 'Failed to delete', 'error')
  }

  return (
    <div className="page animate-fade-in">
      <div style={{
        background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))',
        color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="module-icon" style={{ background: 'var(--purple-soft)', color: 'var(--purple)' }}><Icon name="homework" size={20} /></span>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>{t('nav.homework')}</h1>
            <p style={{ margin: 0, fontSize: '0.8125rem', color: 'rgba(255,255,255,0.8)' }}>{user?.educationLevel ?? 'SHS'}</p>
          </div>
        </div>
      </div>

      <div className="stat-grid" style={{ marginBottom: 14 }}>
        <div className="stat-tile">
          <div className="num">{data?.length ?? 0}</div>
          <div className="lbl">{t('homework.all')}</div>
        </div>
        <div className="stat-tile">
          <div className="num">{mine?.length ?? 0}</div>
          <div className="lbl">{t('homework.myQuestions')}</div>
        </div>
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
          <Card className="card-row" style={{ marginBottom: 10, position: 'relative' }}>
            {q.userId === user?.id && (
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); deleteQuestion(q.id) }}
                className="btn btn-sm"
                style={{ position: 'absolute', top: 8, right: 8, background: 'var(--red-soft)', color: 'var(--red)', border: 'none', borderRadius: 8, padding: '4px 8px', zIndex: 1 }}
              >
                <Icon name="close" size={14} />
              </button>
            )}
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
