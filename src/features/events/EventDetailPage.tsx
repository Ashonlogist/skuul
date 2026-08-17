import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { Card, Icon, Spinner, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'

export function EventDetailPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()

  const { data: event, loading } = useApiData(() => api.getEvent(id), [id])

  if (loading) return <Spinner />
  if (!event) return <div className="page animate-fade-in"><EmptyState icon="events" title={t('common.notFound')} /></div>

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(135deg, var(--purple-700), var(--purple-500))', borderRadius: 14, padding: '20px 16px', marginBottom: 16, color: '#fff' }}>
        <div className="row" style={{ gap: 8, marginBottom: 8 }}>
          <Link to="/events" className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)' }}>{event.title}</h2>
        </div>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <span className="small" style={{ color: 'rgba(255,255,255,0.85)' }}>
            {new Date(event.startsAt).toLocaleString()} – {new Date(event.endsAt).toLocaleTimeString()}
          </span>
        </div>
      </div>

      <div className="wrap row" style={{ gap: 6, marginBottom: 12 }}>
        <span className={`badge badge-${event.kind === 'competition' ? 'gold' : event.kind === 'live_class' ? 'success' : 'neutral'}`}>{event.kind.replace('_', ' ')}</span>
        {event.schoolId && <span className="badge badge-neutral">School Event</span>}
      </div>

      <Card style={{ marginBottom: 12 }}>
        <p style={{ margin: 0 }}>{event.description}</p>
      </Card>

      <Card className="muted">
        <div className="meta">
          <Icon name="calendar" size={16} />
          <span>{new Date(event.startsAt).toLocaleDateString()}</span>
        </div>
        <div className="meta" style={{ marginTop: 8 }}>
          <Icon name="clock" size={16} />
          <span>{new Date(event.startsAt).toLocaleTimeString()} – {new Date(event.endsAt).toLocaleTimeString()}</span>
        </div>
      </Card>
    </div>
  )
}
