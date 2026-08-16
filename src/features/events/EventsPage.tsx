import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { Card, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'

export function EventsPage() {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<'ALL' | 'upcoming' | 'today'>('ALL')

  const { data: events, loading } = useApiData(() => api.listEvents({}), [])

  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const tomorrow = new Date(today); tomorrow.setDate(tomorrow.getDate() + 1)

  const sorted = [...(events ?? [])].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const filtered = sorted.filter((e) => {
    const start = new Date(e.startsAt)
    if (filter === 'upcoming') return start >= now
    if (filter === 'today') return start >= today && start < tomorrow
    return true
  })

  return (
    <div className="page">
      <h2 className="page-title" style={{ fontSize: 18, marginBottom: 12 }}>{t('nav.events')}</h2>
      <div className="wrap row" style={{ margin: '0 0 12px', gap: 6 }}>
        {(['ALL', 'upcoming', 'today'] as const).map((f) => (
          <button key={f} className={`badge ${filter === f ? 'badge-info' : 'badge-neutral'}`} style={{ border: 'none' }} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {filtered.length === 0 && !loading && <EmptyState icon="events" title="No events" body="Live classes, exam deadlines and competitions land here." />}
      {filtered.map((e) => {
        const start = new Date(e.startsAt)
        return (
          <Card key={e.id} className="card-row" style={{ marginBottom: 10 }}>
            <div style={{ textAlign: 'center', minWidth: 46 }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--blue-800)' }}>{start.getDate()}</div>
              <div className="small muted">{start.toLocaleString('en', { month: 'short' })}</div>
            </div>
            <div className="card-body">
              <div className="card-title">{e.title}</div>
              <div className="card-sub">{e.description}</div>
              <div className="meta" style={{ marginTop: 4 }}>
                <span className={`badge ${e.kind === 'exam_deadline' ? 'badge-danger' : e.kind === 'live_class' ? 'badge-info' : e.kind === 'competition' ? 'badge-gold' : 'badge-neutral'}`}>{e.kind}</span>
                <span>{start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
            </div>
          </Card>
        )
      })}
    </div>
  )
}
