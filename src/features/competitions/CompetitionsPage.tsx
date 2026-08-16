import { useState } from 'react'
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
    <div className="page">
      <h2 className="page-title" style={{ fontSize: 18, marginBottom: 12 }}>{t('nav.competitions')}</h2>
      <SegmentedControl
        options={[{ value: 'ALL', label: 'All' }, { value: 'open', label: 'Open' }, { value: 'upcoming', label: 'Upcoming' }, { value: 'closed', label: 'Closed' }]}
        value={filter}
        onChange={setFilter}
      />

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {filtered.length === 0 && !loading && <EmptyState icon="competitions" title="No competitions" body="Inter-school competitions are announced here." />}
      {filtered.map((c) => {
        const isLive = new Date(c.startAt).getTime() <= now && new Date(c.endAt).getTime() >= now
        return (
          <Card key={c.id} className="card-tappable" style={{ marginBottom: 12 }}>
            <div className="row between" style={{ alignItems: 'flex-start' }}>
              <div>
                <div className="card-title" style={{ fontSize: 16 }}>{c.title}</div>
                <div className="card-sub">{c.level} · {c.mode}</div>
              </div>
              <span className={`badge ${isLive ? 'badge-danger' : c.status === 'scheduled' ? 'badge-info' : 'badge-neutral'}`}>
                <span className="live-dot" /> {isLive ? 'LIVE' : c.status}
              </span>
            </div>
            <div className="meta" style={{ marginTop: 8 }}>
              <span>📅 {new Date(c.startAt).toLocaleDateString()} → {new Date(c.endAt).toLocaleDateString()}</span>
              <span>· {c.schools.length} schools</span>
            </div>
          </Card>
        )
      })}
    </div>
  )
}
