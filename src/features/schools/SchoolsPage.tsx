import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { Card, Icon, Input, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'

export function SchoolsPage() {
  const { t } = useTranslation()
  const { data: schools, loading } = useApiData(() => api.listSchools(), [])
  const [q, setQ] = useState('')

  const filtered = (schools ?? []).filter((s) => s.name.toLowerCase().includes(q.toLowerCase()))

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))', color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14 }}>
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <span className="module-icon" style={{ background: 'var(--blue-100)', color: 'var(--blue-800)' }}><Icon name="schools" size={20} /></span>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700 }}>{t('nav.schools')}</div>
        </div>
      </div>

      <Input placeholder={t('schools.searchPlaceholder')} value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {schools && schools.length === 0 && <EmptyState icon="schools" title={t('schools.emptyTitle')} body={t('schools.emptyBody')} />}
      {filtered.map((s) => (
        <Link key={s.id} to={`/schools/${s.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: 'var(--blue-100)', color: 'var(--blue-800)' }}><Icon name="schools" size={20} /></span>
            <div className="card-body">
              <div className="card-title">{s.name} {s.officialBadge && <span className="badge badge-success">{t('schools.officialBadge')}</span>}</div>
              <div className="card-sub">{s.city ?? s.region ?? ''} · {s.levels.join(' · ')}</div>
            </div>
            <Icon name="chevron" size={18} className="faint" />
          </Card>
        </Link>
      ))}
      {filtered.length === 0 && schools && schools.length > 0 && <Card className="muted small" style={{ textAlign: 'center' }}>{t('schools.noMatch', { query: q })}</Card>}
    </div>
  )
}
