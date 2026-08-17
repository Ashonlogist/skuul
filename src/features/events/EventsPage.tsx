import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { Card, EmptyState, Icon } from '../../components/ui'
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
    <div className="page animate-fade-in">
      <div style={{
        background: 'linear-gradient(160deg, var(--gold-soft), var(--warn))',
        color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14,
      }}>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ marginTop: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>
              {t('nav.events')}
            </h1>
            <p style={{ marginBottom: 0, fontSize: '0.8125rem', color: 'rgba(255,255,255,0.8)' }}>
              {t('events.emptyBody')}
            </p>
          </div>
          <span className="module-icon" style={{ background: 'var(--gold-soft)', color: 'var(--warn)' }}>
            <Icon name="calendar" size={20} />
          </span>
        </div>
      </div>

      <div className="wrap row" style={{ margin: '0 0 12px', gap: 6 }}>
        {(['ALL', 'upcoming', 'today'] as const).map((f) => (
          <button key={f} className={`badge ${filter === f ? 'badge-info' : 'badge-neutral'}`} style={{ border: 'none' }} onClick={() => setFilter(f)}>{f}</button>
        ))}
      </div>

      <div className="section-title">{t('nav.events')}</div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {filtered.length === 0 && !loading && (
        <EmptyState
          icon="events"
          title={t('events.emptyTitle')}
          body={t('events.emptyBody')}
        />
      )}
      {filtered.map((e) => {
        const start = new Date(e.startsAt)
        return (
          <Link key={e.id} to={`/events/${e.id}`} style={{ textDecoration: 'none' }}>
            <Card className="card-row" style={{ marginBottom: 10 }}>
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
          </Link>
        )
      })}
    </div>
  )
}
