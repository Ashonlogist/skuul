import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Card, Icon, EmptyState, SegmentedControl } from '../../components/ui'
import { api, useUserMap } from '../../lib/useData'

const METRICS = ['overall', 'competitions', 'teaching', 'tests'] as const

export function LeaderboardsPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const userMap = useUserMap()
  const [scope, setScope] = useState<'school' | 'individual'>('individual')
  const [metric, setMetric] = useState<string>('overall')

  const { data: rows, loading } = useApiData(() => api.listLeaderboards(scope, metric), [scope, metric])
  const { data: schools } = useApiData(() => api.listSchools(), [])

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))', color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 4 }}>
          <span className="module-icon" style={{ background: 'var(--gold-soft)', color: 'var(--warn)' }}>
            <Icon name="trophy" size={20} />
          </span>
          <h2 className="page-title" style={{ fontSize: '1.25rem', fontFamily: 'var(--font-display)', margin: 0 }}>{t('nav.leaderboards')}</h2>
        </div>
      </div>

      <SegmentedControl options={[{ value: 'individual', label: t('leaderboards.skuuldents') }, { value: 'school', label: t('leaderboards.schools') }]} value={scope} onChange={setScope} />
      <div className="wrap row" style={{ margin: '12px 0', gap: 6 }}>
        {METRICS.map((m) => (
          <button key={m} className={`badge ${metric === m ? 'badge-info' : 'badge-neutral'}`} style={{ border: 'none' }} onClick={() => setMetric(m)}>{m}</button>
        ))}
      </div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {rows && rows.length === 0 && <EmptyState icon="trophy" title={t('leaderboards.emptyTitle')} body={t('leaderboards.emptyBody')} />}
      {rows?.map((r, i) => {
        const name = scope === 'school'
          ? schools?.find((s) => s.id === r.schoolId)?.name
          : userMap.get(r.userId ?? '')?.displayName
        const isMe = scope === 'individual' && r.userId === user?.id
        return (
          <Card key={r.id} className={`card-row ${isMe ? 'ring-blue' : ''}`} style={{ marginBottom: 8 }}>
            <div style={{ width: 34, height: 34, borderRadius: 50, display: 'grid', placeItems: 'center', background: i === 0 ? 'var(--gold-soft)' : i === 1 ? '#eef2f6' : i === 2 ? '#f6e3d0' : 'var(--line)', fontWeight: 800, color: i === 0 ? 'var(--warn)' : 'var(--ink)' }}>
              {i + 1}
            </div>
            <Avatar name={name ?? '?'} size={36} />
            <div className="card-body">
              <div className="card-title">{name ?? '—'}</div>
              <div className="small faint">{r.metric} · {r.period}</div>
            </div>
            <strong style={{ color: 'var(--blue-800)' }}>{r.score}</strong>
          </Card>
        )
      })}
    </div>
  )
}
