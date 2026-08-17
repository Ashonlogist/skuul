import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { Card, Icon, Spinner, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'

export function CompetitionDetailPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()

  const { data: competition, loading } = useApiData(() => api.getCompetition(id), [id])

  if (loading) return <Spinner />
  if (!competition) return <div className="page animate-fade-in"><EmptyState icon="competitions" title={t('common.notFound')} /></div>

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(135deg, var(--gold-700), var(--gold-500))', borderRadius: 14, padding: '20px 16px', marginBottom: 16, color: '#fff' }}>
        <div className="row" style={{ gap: 8, marginBottom: 8 }}>
          <Link to="/competitions" className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)' }}>{competition.title}</h2>
        </div>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <span className="badge badge-gold" style={{ border: 'none' }}>{competition.mode}</span>
          <span className="badge badge-success" style={{ border: 'none' }}>{competition.status}</span>
          <span className="badge" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none' }}>{competition.level}</span>
        </div>
      </div>

      <div className="wrap row" style={{ gap: 6, marginBottom: 12 }}>
        <span className={`badge ${competition.status === 'open' ? 'badge-success' : competition.status === 'completed' ? 'badge-neutral' : 'badge-warn'}`}>
          {competition.status}
        </span>
        <span className="badge badge-neutral">{competition.roundDurationMinutes} min rounds</span>
      </div>

      <Card style={{ marginBottom: 12 }}>
        <div className="meta" style={{ marginBottom: 8 }}>
          <Icon name="calendar" size={16} />
          <span>Starts: {new Date(competition.startAt).toLocaleString()}</span>
        </div>
        <div className="meta">
          <Icon name="calendar" size={16} />
          <span>Ends: {new Date(competition.endAt).toLocaleString()}</span>
        </div>
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <h3 style={{ margin: '0 0 8px', fontSize: '0.95rem' }}>Participating Schools</h3>
        <div className="wrap row" style={{ gap: 6 }}>
          {competition.schools.length > 0 ? (
            competition.schools.map((schoolId) => (
              <Link key={schoolId} to={`/schools/${schoolId}`}>
                <span className="badge badge-neutral">{schoolId}</span>
              </Link>
            ))
          ) : (
            <span className="small muted">No schools registered yet</span>
          )}
        </div>
      </Card>
    </div>
  )
}
