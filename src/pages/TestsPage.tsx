import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardCheck, Clock, Plus, Search } from 'lucide-react'
import { api } from '../lib/api'
import type { Test } from '../lib/types'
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
} from '../components/ui'

export function TestsPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const { data: tests, loading, error, refresh } = useApiList<Test>('tests', { limit: 100 })

  const [search, setSearch] = useState('')
  const [examFilter, setExamFilter] = useState('ALL')
  const [createOpen, setCreateOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    title: '',
    exam_type: 'WASSCE',
    subject: '',
    education_level: 'SHS',
    kind: 'past_questions',
    duration_minutes: '30',
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return tests.filter((t) => {
      if (examFilter !== 'ALL' && t.exam_type !== examFilter) return false
      if (!q) return true
      return `${t.title} ${t.subject} ${t.exam_type}`.toLowerCase().includes(q)
    })
  }, [tests, search, examFilter])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to create a test.')
    setBusy(true)
    const res = await api.create<Test>('tests', {
      title: form.title.trim(),
      exam_type: form.exam_type,
      subject: form.subject.trim(),
      education_level: form.education_level,
      kind: form.kind,
      duration_minutes: Number(form.duration_minutes) || 30,
      question_count: 0,
      creator_id: user.id,
      is_public: 1,
      review_status: 'pending',
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Could not create test.')
    success('Test created! Open it to add questions.')
    setCreateOpen(false)
    setForm({ title: '', exam_type: 'WASSCE', subject: '', education_level: 'SHS', kind: 'past_questions', duration_minutes: '30' })
    refresh()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Assessment"
        title="Exams & Past Questions"
        description="Practice timed BECE, WASSCE, and university tests stored in Skuul."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> New test
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
          <Input placeholder="Search tests or subjects…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
        </div>
        <Select value={examFilter} onChange={(e) => setExamFilter(e.target.value)} className="sm:w-44">
          <option value="ALL">All exam types</option>
          <option value="BECE">BECE</option>
          <option value="WASSCE">WASSCE</option>
          <option value="UNIVERSITY">University</option>
          <option value="MOCK">Mock</option>
        </Select>
      </div>

      {loading ? (
        <LoadingState label="Loading exams…" />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No tests found"
          description="Create a past-question set or mock exam to start practicing."
          action={<Button onClick={() => setCreateOpen(true)}>Create test</Button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((t) => (
            <Link key={t.id} to={`/tests/${t.id}`}>
              <Card hover className="h-full flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="brand">{t.exam_type}</Badge>
                  <Badge tone="gold">{t.education_level}</Badge>
                </div>
                <h3 className="text-base font-bold text-ink flex-1">{t.title}</h3>
                <p className="text-xs text-muted">{t.subject} · {t.kind.replace(/_/g, ' ')}</p>
                <div className="pt-3 border-t border-line flex items-center justify-between text-xs text-muted">
                  <span className="inline-flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> {t.duration_minutes} min</span>
                  <span className="font-semibold text-brand">Start / edit →</span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create exam or quiz">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label htmlFor="tt">Title</Label>
            <Input id="tt" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="tex">Exam type</Label>
              <Select id="tex" value={form.exam_type} onChange={(e) => setForm({ ...form, exam_type: e.target.value })}>
                <option value="BECE">BECE</option>
                <option value="WASSCE">WASSCE</option>
                <option value="UNIVERSITY">UNIVERSITY</option>
                <option value="MOCK">MOCK</option>
              </Select>
            </div>
            <div>
              <Label htmlFor="tlv">Level</Label>
              <Select id="tlv" value={form.education_level} onChange={(e) => setForm({ ...form, education_level: e.target.value })}>
                <option value="JHS">JHS</option>
                <option value="SHS">SHS</option>
                <option value="UNIVERSITY">UNIVERSITY</option>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="tsub">Subject</Label>
              <Input id="tsub" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required />
            </div>
            <div>
              <Label htmlFor="tdur">Duration (min)</Label>
              <Input id="tdur" type="number" min="1" value={form.duration_minutes} onChange={(e) => setForm({ ...form, duration_minutes: e.target.value })} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Create test</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
