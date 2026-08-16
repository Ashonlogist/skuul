import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Icon, Input, Select, Textarea, Spinner, toast } from '../../components/ui'
import { api } from '../../lib/useData'
import type { ResearchSource } from '../../lib/types'

type Style = 'APA' | 'MLA' | 'Chicago'

export function ProjectPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const user = useAppStore((s) => s.user)

  const { data: project, loading } = useApiData(() => api.getProject(id), [id])
  const { data: sources, refresh } = useApiData(() => api.listSources(id), [id])

  const [showAdd, setShowAdd] = useState(false)
  const [title, setTitle] = useState('')
  const [authors, setAuthors] = useState('')
  const [url, setUrl] = useState('')
  const [style, setStyle] = useState<Style>('APA')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading) return <Spinner />
  if (!project) return <div className="page">Project not found</div>

  const isOwner = user?.id === project.userId || project.memberIds?.includes(user?.id ?? '')

  async function addSource(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    setBusy(true)
    const res = await api.addSource(id, { title, authors, url, citationStyle: style, notes })
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? 'Failed', 'error')
    toast('Source added', 'success')
    setTitle(''); setAuthors(''); setUrl(''); setNotes(''); setShowAdd(false); refresh()
  }

  return (
    <div className="page">
      <Link to="/research" className="icon-btn" style={{ marginBottom: 10 }}><Icon name="back" size={20} /></Link>

      <Card style={{ marginBottom: 12 }}>
        <h2 style={{ fontSize: 19, margin: 0 }}>{project.title}</h2>
        <div className="meta" style={{ marginTop: 8 }}>
          <span className={`badge ${project.status === 'draft' ? 'badge-neutral' : 'badge-info'}`}>{project.status}</span>
          <span>{project.kind.replace('_', ' ')}</span>
          {project.memberIds.length > 0 && <span>· {project.memberIds.length + 1} members</span>}
        </div>
      </Card>

      <div className="row between" style={{ marginBottom: 8 }}>
        <div className="section-title" style={{ margin: 0 }}>{t('research.sources')} ({sources?.length ?? 0})</div>
        <Button variant="primary" size="sm" onClick={() => setShowAdd(!showAdd)}><Icon name="plus" size={14} /> {t('research.addSource')}</Button>
      </div>

      {showAdd && (
        <form onSubmit={addSource} className="stack" style={{ marginBottom: 12 }}>
          <Card>
            <Input label="Title" value={title} onChange={(e) => setTitle(e.target.value)} required autoFocus />
            <Input label="Author(s)" placeholder="Amoah, K.; Boateng, E." value={authors} onChange={(e) => setAuthors(e.target.value)} />
            <Input label="URL" value={url} onChange={(e) => setUrl(e.target.value)} />
            <Select label="Citation style" value={style} onChange={(e) => setStyle(e.target.value as Style)}>
              {(['APA', 'MLA', 'Chicago'] as Style[]).map((s) => <option key={s}>{s}</option>)}
            </Select>
            <Textarea label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </Card>
          <Button type="submit" full size="md" disabled={busy}>{busy ? '…' : t('research.addSource')}</Button>
        </form>
      )}

      {sources?.map((s) => <SourceCard key={s.id} source={s} />)}
      {sources && sources.length === 0 && !showAdd && <Card className="muted small" style={{ textAlign: 'center' }}>No sources yet. Add your first reference.</Card>}
    </div>
  )
}

function SourceCard({ source }: { source: ResearchSource }) {
  return (
    <Card className="card-row" style={{ marginBottom: 10, alignItems: 'flex-start' }}>
      <span className="module-icon" style={{ background: 'var(--purple-soft)', color: 'var(--purple)' }}><Icon name="research" size={18} /></span>
      <div className="card-body">
        <div className="card-title">{source.title}</div>
        {source.authors && <div className="card-sub">{source.authors}</div>}
        <div className="small muted" style={{ marginTop: 6 }}>
          <strong>{source.citationStyle} citation:</strong><br />
          {formatCitation(source)}
        </div>
        {source.notes && <p className="small" style={{ marginTop: 6 }}>{source.notes}</p>}
        {source.url && <a href={source.url} target="_blank" rel="noreferrer" className="small" style={{ color: 'var(--blue-800)' }}>{source.url}</a>}
      </div>
    </Card>
  )
}

function formatCitation(s: ResearchSource): string {
  const authors = s.authors ? s.authors.trim() : 'No author'
  const title = s.title.trim()
  const year = s.createdAt.slice(0, 4)
  switch (s.citationStyle) {
    case 'APA':
      return `${authors} (${year}). ${title}.`
    case 'MLA':
      return `${authors}. "${title}." ${year}.`
    case 'Chicago':
      return `${authors}. "${title}." Accessed ${new Date(s.createdAt).toLocaleDateString()}, ${year}.`
  }
}
