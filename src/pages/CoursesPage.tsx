import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { BookOpen, Plus, Search } from 'lucide-react'
import { api } from '../lib/api'
import type { Course } from '../lib/types'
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
  Textarea,
} from '../components/ui'
import { formatGHS } from '../lib/utils'

export function CoursesPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const { data: courses, loading, error, refresh } = useApiList<Course>('courses', { limit: 100 })

  const [search, setSearch] = useState('')
  const [level, setLevel] = useState('ALL')
  const [createOpen, setCreateOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    title: '',
    subject: '',
    education_level: 'SHS',
    topic: '',
    description: '',
    credit_hours: '3',
    price_cedis: '0',
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return courses.filter((c) => {
      if (level !== 'ALL' && c.education_level !== level) return false
      if (!q) return true
      return `${c.title} ${c.subject} ${c.topic || ''} ${c.description || ''}`.toLowerCase().includes(q)
    })
  }, [courses, search, level])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to create a course.')
    if (!form.title.trim() || !form.subject.trim()) return showError('Title and subject are required.')
    setBusy(true)
    const res = await api.create<Course>('courses', {
      title: form.title.trim(),
      subject: form.subject.trim(),
      education_level: form.education_level,
      topic: form.topic.trim() || null,
      description: form.description.trim() || null,
      credit_hours: Number(form.credit_hours) || 0,
      price_cedis: Number(form.price_cedis) || 0,
      is_official: 0,
      teacher_id: user.id,
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Could not create course.')
    success('Course published!')
    setCreateOpen(false)
    setForm({ title: '', subject: '', education_level: 'SHS', topic: '', description: '', credit_hours: '3', price_cedis: '0' })
    refresh()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learn"
        title="Courses"
        description="Structured courses across JHS (BECE), SHS (WASSCE), and University."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> New course
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search by title, subject, or topic…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={level} onChange={(e) => setLevel(e.target.value)} className="sm:w-44">
          <option value="ALL">All levels</option>
          <option value="JHS">JHS / BECE</option>
          <option value="SHS">SHS / WASSCE</option>
          <option value="UNIVERSITY">University</option>
          <option value="OTHER">Other</option>
        </Select>
      </div>

      {loading ? (
        <LoadingState label="Loading courses…" />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title={courses.length === 0 ? 'No courses yet' : 'No matching courses'}
          description={
            courses.length === 0
              ? 'Be the first teacher or student creator to publish a course.'
              : 'Try adjusting your search or level filter.'
          }
          action={<Button onClick={() => setCreateOpen(true)}>Create course</Button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((c) => (
            <Link key={c.id} to={`/courses/${c.id}`}>
              <Card hover className="h-full flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge tone="brand">{c.education_level}</Badge>
                    {Boolean(c.is_official) && <Badge tone="green">Official</Badge>}
                  </div>
                  <span className="text-xs font-bold text-gold">
                    {c.price_cedis > 0 ? formatGHS(c.price_cedis) : 'Free'}
                  </span>
                </div>
                <div className="flex-1 space-y-1.5">
                  <h3 className="text-base font-bold text-ink line-clamp-2">{c.title}</h3>
                  <p className="text-xs font-medium text-brand">{c.subject}{c.topic ? ` · ${c.topic}` : ''}</p>
                  {c.description && <p className="text-xs text-muted line-clamp-3 leading-relaxed">{c.description}</p>}
                </div>
                <div className="pt-3 border-t border-line flex items-center justify-between text-[11px] text-muted">
                  <span>{c.credit_hours} credit hrs</span>
                  <span className="font-semibold text-brand">Open course →</span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create a course" subtitle="Saved directly to the Skuul database">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label htmlFor="ct">Title</Label>
            <Input id="ct" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cs">Subject</Label>
              <Input id="cs" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="Mathematics" required />
            </div>
            <div>
              <Label htmlFor="cl">Level</Label>
              <Select id="cl" value={form.education_level} onChange={(e) => setForm({ ...form, education_level: e.target.value })}>
                <option value="JHS">JHS</option>
                <option value="SHS">SHS</option>
                <option value="UNIVERSITY">UNIVERSITY</option>
                <option value="OTHER">OTHER</option>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="ctop">Topic (optional)</Label>
            <Input id="ctop" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="cdesc">Description</Label>
            <Textarea id="cdesc" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="ccr">Credit hours</Label>
              <Input id="ccr" type="number" step="0.5" min="0" value={form.credit_hours} onChange={(e) => setForm({ ...form, credit_hours: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="cpr">Price (GHS)</Label>
              <Input id="cpr" type="number" step="0.01" min="0" value={form.price_cedis} onChange={(e) => setForm({ ...form, price_cedis: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Publish course</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
