import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Icon, Input, Textarea, toast, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'

export function ClubsPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const navigate = useNavigate()

  const [creating, setCreating] = useState(false)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)

  const { data: clubs, refresh } = useApiData(() => api.listClubs({}), [])

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    setBusy(true)
    const res = await api.createClub(user.id, { name, description, schoolId: user.schoolId })
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? 'Failed', 'error')
    toast('Club created', 'success')
    setCreating(false); setName(''); setDescription(''); refresh()
    navigate(`/clubs/${res.data.id}`)
  }

  async function deleteClub(clubId: string) {
    if (!user) return
    if (!window.confirm('Delete this club?')) return
    const res = await api.deleteClub(user.id, clubId)
    if (res.ok) { toast('Club deleted', 'success'); refresh() }
    else toast(res.error ?? 'Failed to delete', 'error')
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))', color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14 }}>
        <div className="row between" style={{ alignItems: 'center' }}>
          <div className="row" style={{ alignItems: 'center', gap: 10 }}>
            <span className="module-icon" style={{ background: 'var(--pink-soft)', color: 'var(--pink)' }}><Icon name="clubs" size={20} /></span>
            <h2 className="page-title" style={{ fontSize: '1.25rem', margin: 0, fontFamily: 'var(--font-display)' }}>{t('nav.clubs')}</h2>
          </div>
          <button className="btn btn-primary btn-sm" onClick={() => setCreating(!creating)}><Icon name="plus" size={16} /> {t('clubs.new')}</button>
        </div>
      </div>

      {creating && (
        <form onSubmit={create} className="stack" style={{ marginBottom: 14 }}>
          <Card>
            <Input label={t('clubs.name')} value={name} onChange={(e) => setName(e.target.value)} required autoFocus />
            <Textarea label={t('common.description')} value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
          </Card>
          <Button type="submit" full size="md" disabled={busy}>{busy ? '…' : t('clubs.create')}</Button>
        </form>
      )}

      {clubs && clubs.length === 0 && !creating && (
        <EmptyState icon="clubs" title={t('clubs.emptyTitle')} body={t('clubs.emptyBody')} action={<button className="btn btn-primary btn-md" onClick={() => setCreating(true)}>{t('clubs.new')}</button>} />
      )}
      {clubs?.map((c) => (
        <Link key={c.id} to={`/clubs/${c.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10, position: 'relative' }}>
            {c.creatorId === user?.id && (
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); deleteClub(c.id) }}
                className="btn btn-sm"
                style={{ position: 'absolute', top: 8, right: 8, background: 'var(--red-soft)', color: 'var(--red)', border: 'none', borderRadius: 8, padding: '4px 8px', zIndex: 1 }}
              >
                <Icon name="close" size={14} />
              </button>
            )}
            <span className="module-icon" style={{ background: 'var(--pink-soft)', color: 'var(--pink)' }}><Icon name="clubs" size={20} /></span>
            <div className="card-body">
              <div className="card-title">{c.name}</div>
              <div className="card-sub">{c.description.slice(0, 90)}…</div>
              <div className="meta" style={{ marginTop: 4 }}>
                <span className={`badge ${c.affiliationStatus === 'school_approved' ? 'badge-success' : c.affiliationStatus === 'pending_school_approval' ? 'badge-warn' : 'badge-neutral'}`}>{c.affiliationStatus}</span>
              </div>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  )
}
