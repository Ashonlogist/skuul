import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { Card, Icon, EmptyState, SegmentedControl } from '../../components/ui'
import { api } from '../../lib/useData'

export function CompetitionsPage() {
  const { t } = useTranslation()
  const [filter, setFilter] = useState<'ALL' | 'open' | 'upcoming' | 'closed'>('ALL')

  const { data: comps, loading } = useApiData(() => api.listCompetitions(), [])

  const now = Date.now()
  const filtered = (comps ?? []).filter((c) => {
    if (filter === 'ALL') return true
    const start = new Date(c.startAt).getTime()
    const end = new Date(c.endAt).getTime()
    if (filter === 'open') return start <= now && end >= now
    if (filter === 'upcoming') return start > now
    return end < now
  })

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))', color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14 }}>
        <div className="row" style={{ alignItems: 'center', gap: 10 }}>
          <span className="module-icon" style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}><Icon name="competitions" size={20} /></span>
          <h2 className="page-title" style={{ fontSize: '1.25rem', margin: 0, fontFamily: 'var(--font-display)' }}>{t('competitions.title')}</h2>
        </div>
      </div>

      <SegmentedControl
        options={[{ value: 'ALL', label: t('common.all') }, { value: 'open', label: t('competitions.open') }, { value: 'upcoming', label: t('competitions.upcoming') }, { value: 'closed', label: t('competitions.closed') }]}
        value={filter}
        onChange={setFilter}
      />

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {filtered.length === 0 && !loading && <EmptyState icon="competitions" title={t('competitions.emptyTitle')} body={t('competitions.emptyBody')} />}
      {filtered.map((c) => {
        const isLive = new Date(c.startAt).getTime() <= now && new Date(c.endAt).getTime() >= now
        return (
          <Link key={c.id} to={`/competitions/${c.id}`} style={{ textDecoration: 'none' }}>
            <Card className="card-row" style={{ marginBottom: 10 }}>
              <span className="module-icon" style={{ background: 'var(--orange-soft)', color: 'var(--orange)' }}><Icon name="competitions" size={20} /></span>
              <div className="card-body">
                <div className="card-title">{c.title}</div>
                <div className="card-sub">{c.level} · {c.mode}</div>
                <div className="meta" style={{ marginTop: 4 }}>
                  <span className={`badge ${isLive ? 'badge-danger' : c.status === 'scheduled' ? 'badge-info' : 'badge-neutral'}`}>
                    <span className="live-dot" /> {isLive ? 'LIVE' : c.status}
                  </span>
                  <span>📅 {new Date(c.startAt).toLocaleDateString()} → {new Date(c.endAt).toLocaleDateString()}</span>
                  <span>· {c.schools.length} schools</span>
                </div>
              </div>
            </Card>
          </Link>
        )
      })}
    </div>
  )
}
