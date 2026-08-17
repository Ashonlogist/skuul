import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Icon, Input, Select, toast, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'
import type { EducationLevel } from '../../lib/types'

export function ResearchPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const navigate = useNavigate()

  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<'sba' | 'project_work' | 'research_paper' | 'thesis'>('sba')
  const [level, setLevel] = useState<EducationLevel>(user?.educationLevel ?? 'SHS')
  const [busy, setBusy] = useState(false)

  const { data: projects, refresh } = useApiData(() => api.listProjects(user?.id ?? ''), [user?.id])

  async function create(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    setBusy(true)
    const res = await api.createProject(user.id, { title, kind, level, status: 'draft' })
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? 'Failed', 'error')
    toast('Project created', 'success')
    setCreating(false); setTitle(''); refresh()
    navigate(`/research/${res.data.id}`)
  }

  async function deleteProject(projectId: string) {
    if (!user) return
    if (!window.confirm('Delete this project?')) return
    const res = await api.deleteProject(user.id, projectId)
    if (res.ok) { toast('Project deleted', 'success'); refresh() }
    else toast(res.error ?? 'Failed to delete', 'error')
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(160deg, var(--indigo-soft), var(--indigo))', color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="module-icon" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}><Icon name="research" size={20} /></span>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', margin: 0 }}>{t('nav.research')}</h2>
          </div>
          <button className="btn btn-primary btn-sm" style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff' }} onClick={() => setCreating(!creating)}><Icon name="plus" size={16} /> {t('research.new')}</button>
        </div>
      </div>

      {creating && (
        <form onSubmit={create} className="stack" style={{ marginBottom: 14 }}>
          <Card>
            <Input label={t('common.title')} value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
            <Select label="Kind" value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              {(['sba', 'project_work', 'research_paper', 'thesis'] as const).map((k) => <option key={k} value={k}>{k.replace('_', ' ')}</option>)}
            </Select>
            <Select label={t('onboarding.level')} value={level} onChange={(e) => setLevel(e.target.value as EducationLevel)}>
              {(['JHS', 'SHS', 'UNIVERSITY', 'OTHER'] as EducationLevel[]).map((l) => <option key={l}>{l}</option>)}
            </Select>
          </Card>
          <Button type="submit" full size="md" disabled={busy}>{busy ? '…' : t('research.create')}</Button>
        </form>
      )}

      {projects && projects.length === 0 && !creating && (
        <EmptyState icon="research" title={t('research.emptyTitle')} body={t('research.emptyBody')} action={<button className="btn btn-primary btn-md" onClick={() => setCreating(true)}>{t('research.new')}</button>} />
      )}
      {projects?.map((p) => (
        <Link key={p.id} to={`/research/${p.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10, position: 'relative' }}>
            {p.userId === user?.id && (
              <button
                onClick={(e) => { e.preventDefault(); e.stopPropagation(); deleteProject(p.id) }}
                className="btn btn-sm"
                style={{ position: 'absolute', top: 8, right: 8, background: 'var(--red-soft)', color: 'var(--red)', border: 'none', borderRadius: 8, padding: '4px 8px', zIndex: 1 }}
              >
                <Icon name="close" size={14} />
              </button>
            )}
            <span className="module-icon" style={{ background: 'var(--purple-soft)', color: 'var(--purple)' }}><Icon name="research" size={20} /></span>
            <div className="card-body">
              <div className="card-title">{p.title}</div>
              <div className="meta" style={{ marginTop: 4 }}>
                <span className={`badge ${p.status === 'draft' ? 'badge-neutral' : p.status === 'in_progress' ? 'badge-info' : p.status === 'submitted' ? 'badge-success' : 'badge-gold'}`}>{p.status}</span>
                <span>{p.kind.replace('_', ' ')} · {p.level}</span>
              </div>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  )
}
