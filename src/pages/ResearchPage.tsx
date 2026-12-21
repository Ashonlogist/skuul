import { useState } from 'react'
import { Archive, FlaskConical, Plus } from 'lucide-react'
import { api } from '../lib/api'
import type { ProjectArchiveEntry, ResearchOutlineItem, ResearchProject, ResearchSource } from '../lib/types'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useApiList } from '../hooks/useApiList'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  Modal,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from '../components/ui'

export function ResearchPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const [tab, setTab] = useState<'projects' | 'archive'>('projects')
  const [active, setActive] = useState<ResearchProject | null>(null)
  const [createProj, setCreateProj] = useState(false)
  const [createArch, setCreateArch] = useState(false)
  const [busy, setBusy] = useState(false)
  const [projForm, setProjForm] = useState({ title: '', description: '' })
  const [archForm, setArchForm] = useState({ title: '', description: '', level: 'UNIVERSITY', kind: 'project', file_url: '' })
  const [srcTitle, setSrcTitle] = useState('')
  const [srcUrl, setSrcUrl] = useState('')
  const [outlineTitle, setOutlineTitle] = useState('')

  const projects = useApiList<ResearchProject>('research_projects', user ? { userId: user.id, limit: 100 } : undefined, Boolean(user))
  const sources = useApiList<ResearchSource>('research_sources', { limit: 200 })
  const outlines = useApiList<ResearchOutlineItem>('research_outline_items', { limit: 200 })
  const archive = useApiList<ProjectArchiveEntry>('project_archive_entries', { limit: 100 })

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to create a research project.')
    setBusy(true)
    const res = await api.create<ResearchProject>('research_projects', {
      user_id: user.id,
      title: projForm.title.trim(),
      description: projForm.description.trim() || null,
      status: 'draft',
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Failed to create project.')
    success('Research project created')
    setCreateProj(false)
    setProjForm({ title: '', description: '' })
    projects.refresh()
  }

  const handleAddSource = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!active || !srcTitle.trim()) return
    const res = await api.create<ResearchSource>('research_sources', {
      project_id: active.id,
      title: srcTitle.trim(),
      url: srcUrl.trim() || null,
      type: 'web',
    })
    if (!res.ok || !res.data) return showError(res.error ?? 'Could not add source.')
    sources.setData((prev) => [...prev, res.data!])
    setSrcTitle('')
    setSrcUrl('')
  }

  const handleAddOutline = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!active || !outlineTitle.trim()) return
    const existingCount = outlines.data.filter((o) => o.project_id === active.id).length
    const res = await api.create<ResearchOutlineItem>('research_outline_items', {
      project_id: active.id,
      title: outlineTitle.trim(),
      order: existingCount + 1,
    })
    if (!res.ok || !res.data) return showError(res.error ?? 'Could not add outline item.')
    outlines.setData((prev) => [...prev, res.data!])
    setOutlineTitle('')
  }

  const handleCreateArchive = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to submit to the archive.')
    setBusy(true)
    const res = await api.create<ProjectArchiveEntry>('project_archive_entries', {
      user_id: user.id,
      title: archForm.title.trim(),
      description: archForm.description.trim() || null,
      level: archForm.level,
      kind: archForm.kind,
      file_url: archForm.file_url.trim() || null,
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Submission failed.')
    success('Added to archive!')
    setCreateArch(false)
    setArchForm({ title: '', description: '', level: 'UNIVERSITY', kind: 'project', file_url: '' })
    archive.refresh()
  }

  const activeSources = active ? sources.data.filter((s) => s.project_id === active.id) : []
  const activeOutlines = active ? outlines.data.filter((o) => o.project_id === active.id) : []

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Scholarship"
        title="Research Lab & Archive"
        description="Track sources, build paper outlines, and publish completed projects."
        actions={
          <Button onClick={() => (tab === 'projects' ? setCreateProj(true) : setCreateArch(true))}>
            <Plus className="w-4 h-4" /> {tab === 'projects' ? 'New project' : 'Submit archive'}
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'projects', label: 'My Projects', count: projects.data.length },
          { id: 'archive', label: 'Project Archive', count: archive.data.length },
        ]}
      />

      {tab === 'projects' ? (
        !user ? (
          <EmptyState icon={FlaskConical} title="Sign in to manage projects" description="Your research projects, sources, and outlines are saved to your account." />
        ) : projects.loading ? (
          <LoadingState />
        ) : projects.error ? (
          <ErrorState message={projects.error} onRetry={projects.refresh} />
        ) : projects.data.length === 0 ? (
          <EmptyState icon={FlaskConical} title="No research projects yet" description="Create a workspace to organize references and outline chapters." action={<Button onClick={() => setCreateProj(true)}>New project</Button>} />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.data.map((p) => (
              <Card key={p.id} hover onClick={() => setActive(p)} className="space-y-2">
                <Badge tone="brand">{p.status}</Badge>
                <h3 className="text-base font-bold text-ink">{p.title}</h3>
                {p.description && <p className="text-xs text-muted line-clamp-3">{p.description}</p>}
              </Card>
            ))}
          </div>
        )
      ) : archive.loading ? (
        <LoadingState />
      ) : archive.error ? (
        <ErrorState message={archive.error} onRetry={archive.refresh} />
      ) : archive.data.length === 0 ? (
        <EmptyState icon={Archive} title="Archive is empty" description="Publish completed theses, lab reports, or capstones for others to cite." action={<Button onClick={() => setCreateArch(true)}>Submit entry</Button>} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {archive.data.map((a) => (
            <Card key={a.id} className="space-y-2">
              <div className="flex items-center gap-1.5">
                <Badge tone="brand">{a.level}</Badge>
                <Badge>{a.kind}</Badge>
              </div>
              <h3 className="text-base font-bold text-ink">{a.title}</h3>
              {a.description && <p className="text-xs text-muted">{a.description}</p>}
              {a.file_url && (
                <a href={a.file_url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand hover:underline inline-block pt-1">
                  Open resource →
                </a>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={createProj} onClose={() => setCreateProj(false)} title="New research project">
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div><Label>Title</Label><Input value={projForm.title} onChange={(e) => setProjForm({ ...projForm, title: e.target.value })} required /></div>
          <div><Label>Description</Label><Textarea rows={3} value={projForm.description} onChange={(e) => setProjForm({ ...projForm, description: e.target.value })} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateProj(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Create</Button>
          </div>
        </form>
      </Modal>

      <Modal open={createArch} onClose={() => setCreateArch(false)} title="Submit to project archive">
        <form onSubmit={handleCreateArchive} className="space-y-3">
          <div><Label>Title</Label><Input value={archForm.title} onChange={(e) => setArchForm({ ...archForm, title: e.target.value })} required /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Level</Label><Select value={archForm.level} onChange={(e) => setArchForm({ ...archForm, level: e.target.value })}><option value="JHS">JHS</option><option value="SHS">SHS</option><option value="UNIVERSITY">UNIVERSITY</option></Select></div>
            <div><Label>Kind</Label><Select value={archForm.kind} onChange={(e) => setArchForm({ ...archForm, kind: e.target.value })}><option value="project">Project</option><option value="thesis">Thesis</option><option value="lab_report">Lab report</option></Select></div>
          </div>
          <div><Label>Description</Label><Textarea rows={3} value={archForm.description} onChange={(e) => setArchForm({ ...archForm, description: e.target.value })} /></div>
          <div><Label>File URL (optional)</Label><Input type="url" value={archForm.file_url} onChange={(e) => setArchForm({ ...archForm, file_url: e.target.value })} /></div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateArch(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Submit</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(active)} onClose={() => setActive(null)} title={active?.title || ''} subtitle={active?.description || undefined} maxWidth="max-w-xl">
        <div className="space-y-6">
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted">Outline ({activeOutlines.length})</h4>
            {activeOutlines.map((o) => (
              <div key={o.id} className="px-3 py-2 rounded-lg bg-surface2 text-sm text-ink">{o.order}. {o.title}</div>
            ))}
            <form onSubmit={handleAddOutline} className="flex gap-2">
              <Input placeholder="Add outline section…" value={outlineTitle} onChange={(e) => setOutlineTitle(e.target.value)} />
              <Button size="sm" type="submit">Add</Button>
            </form>
          </div>
          <div className="space-y-2.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-muted">Sources ({activeSources.length})</h4>
            {activeSources.map((s) => (
              <div key={s.id} className="px-3 py-2 rounded-lg bg-surface2 text-sm flex items-center justify-between gap-2">
                <span className="truncate">{s.title}</span>
                {s.url && <a href={s.url} target="_blank" rel="noreferrer" className="text-xs text-brand font-semibold shrink-0">Link</a>}
              </div>
            ))}
            <form onSubmit={handleAddSource} className="grid sm:grid-cols-5 gap-2">
              <Input className="sm:col-span-2" placeholder="Source title" value={srcTitle} onChange={(e) => setSrcTitle(e.target.value)} />
              <Input className="sm:col-span-2" placeholder="URL (optional)" value={srcUrl} onChange={(e) => setSrcUrl(e.target.value)} />
              <Button size="sm" type="submit">Add</Button>
            </form>
          </div>
        </div>
      </Modal>
    </div>
  )
}
