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
    <div className="page">
      <h2 className="page-title" style={{ fontSize: 18, marginBottom: 12 }}>{t('nav.schools')}</h2>
      <Input placeholder="Search schools in Ghana…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 12 }} />

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {schools && schools.length === 0 && <EmptyState icon="schools" title="No schools yet" body="Schools register with evidence (GES approval) to unlock official badges." />}
      {filtered.map((s) => (
        <Link key={s.id} to={`/schools/${s.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: 'var(--blue-100)', color: 'var(--blue-800)' }}><Icon name="schools" size={20} /></span>
            <div className="card-body">
              <div className="card-title">{s.name} {s.officialBadge && <span className="badge badge-success">Official</span>}</div>
              <div className="card-sub">{s.city ?? s.region ?? ''} · {s.levels.join(' · ')}</div>
            </div>
            <Icon name="chevron" size={18} className="faint" />
          </Card>
        </Link>
      ))}
      {filtered.length === 0 && schools && schools.length > 0 && <Card className="muted small" style={{ textAlign: 'center' }}>No schools match "{q}".</Card>}
    </div>
  )
}
