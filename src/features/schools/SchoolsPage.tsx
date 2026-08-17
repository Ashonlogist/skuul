import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { Card, Icon, Input, EmptyState, Button, toast } from '../../components/ui'
import { api } from '../../lib/useData'
import { useAppStore } from '../../context/store'

export function SchoolsPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const navigate = useNavigate()
  const { data: schools, loading, refresh } = useApiData(() => api.listSchools(), [])
  const [q, setQ] = useState('')
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newCity, setNewCity] = useState('')
  const [newRegion, setNewRegion] = useState('')

  const filtered = (schools ?? []).filter((s) => s.name.toLowerCase().includes(q.toLowerCase()))

  async function handleCreate() {
    if (!user || !newName.trim()) return
    setCreating(true)
    const res = await api.createSchool(user.id, { name: newName, city: newCity, region: newRegion, levels: ['SHS'] })
    setCreating(false)
    if (res.ok && res.data) {
      toast('School created!', 'success')
      setNewName(''); setNewCity(''); setNewRegion('')
      refresh()
      navigate(`/schools/${res.data.id}`)
    } else toast(res.error ?? 'Failed', 'error')
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))', color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14 }}>
        <div className="row" style={{ gap: 10, alignItems: 'center' }}>
          <span className="module-icon" style={{ background: 'var(--blue-100)', color: 'var(--blue-800)' }}><Icon name="schools" size={20} /></span>
          <div style={{ flex: 1, fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700 }}>{t('nav.schools')}</div>
          <button onClick={() => setCreating(!creating)} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', borderRadius: 'var(--r-full)', width: 36, height: 36, display: 'grid', placeItems: 'center', color: '#fff', cursor: 'pointer' }}>
            <Icon name={creating ? 'close' : 'plus'} size={20} />
          </button>
        </div>
      </div>

      {creating && (
        <Card className="stack" style={{ marginBottom: 14 }}>
          <Input label="School name" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Accra Academy" />
          <Input label="City" value={newCity} onChange={(e) => setNewCity(e.target.value)} placeholder="e.g. Accra" />
          <Input label="Region" value={newRegion} onChange={(e) => setNewRegion(e.target.value)} placeholder="e.g. Greater Accra" />
          <Button full onClick={handleCreate} disabled={!newName.trim()}>Create School</Button>
        </Card>
      )}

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
