import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Radio, Users, Video } from 'lucide-react'
import { api } from '../lib/api'
import type { Classroom, Enrollment, LiveSession } from '../lib/types'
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
import { formatGHS, formatRelativeTime, nowIso } from '../lib/utils'

export function ClassroomsPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const navigate = useNavigate()
  const [tab, setTab] = useState<'live' | 'classrooms'>('live')
  const [createOpen, setCreateOpen] = useState(false)
  const [sessionModal, setSessionModal] = useState<Classroom | null>(null)
  const [sessionTitle, setSessionTitle] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    title: '',
    subject: '',
    education_level: 'SHS',
    description: '',
    price_cedis: '0',
  })

  const classrooms = useApiList<Classroom>('classrooms', { limit: 100 })
  const sessions = useApiList<LiveSession>('live_sessions', { limit: 100 })
  const enrollments = useApiList<Enrollment>('enrollments', user ? { userId: user.id, limit: 100 } : undefined, Boolean(user))

  const enrolledIds = new Set(enrollments.data.map((e) => e.classroom_id))

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to create a classroom.')
    setBusy(true)
    const price = Number(form.price_cedis) || 0
    const res = await api.create<Classroom>('classrooms', {
      teacher_id: user.id,
      title: form.title.trim(),
      subject: form.subject.trim(),
      education_level: form.education_level,
      description: form.description.trim() || null,
      is_paid: price > 0 ? 1 : 0,
      price_cedis: price,
      is_public: 1,
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Failed to create classroom.')
    success('Classroom created!')
    setCreateOpen(false)
    setForm({ title: '', subject: '', education_level: 'SHS', description: '', price_cedis: '0' })
    classrooms.refresh()
  }

  const handleEnroll = async (cls: Classroom) => {
    if (!user) return showError('Sign in to enroll.')
    const res = await api.create<Enrollment>('enrollments', {
      user_id: user.id,
      classroom_id: cls.id,
      payment_method: cls.is_paid ? 'pending' : 'free',
      enrolled_at: nowIso(),
    })
    if (!res.ok) return showError(res.error ?? 'Could not enroll.')
    success(`Enrolled in ${cls.title}`)
    enrollments.refresh()
  }

  const handleStartSession = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !sessionModal || !sessionTitle.trim()) return
    setBusy(true)
    const res = await api.create<LiveSession>('live_sessions', {
      classroom_id: sessionModal.id,
      teacher_id: user.id,
      title: sessionTitle.trim(),
      is_public: sessionModal.is_public,
      status: 'live',
      started_at: nowIso(),
      viewer_count: 1,
    })
    setBusy(false)
    if (!res.ok || !res.data) return showError(res.error ?? 'Failed to launch live session.')
    success('Live session started!')
    setSessionModal(null)
    setSessionTitle('')
    navigate(`/live/${res.data.id}`)
  }

  const loading = classrooms.loading || sessions.loading
  const error = classrooms.error || sessions.error

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Live Learning"
        title="Classrooms & Live Rooms"
        description="Attend live whiteboard lessons or launch a session for your enrolled students."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> New classroom
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'live', label: 'Live Sessions', count: sessions.data.length },
          { id: 'classrooms', label: 'All Classrooms', count: classrooms.data.length },
        ]}
      />

      {loading ? (
        <LoadingState label="Loading classrooms…" />
      ) : error ? (
        <ErrorState message={error} onRetry={() => { classrooms.refresh(); sessions.refresh() }} />
      ) : tab === 'live' ? (
        sessions.data.length === 0 ? (
          <EmptyState
            icon={Radio}
            title="No live sessions yet"
            description="Create a classroom and launch a live whiteboard room to start teaching."
            action={<Button onClick={() => setTab('classrooms')}>Browse classrooms</Button>}
          />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {sessions.data.map((s) => (
              <Card key={s.id} className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <Badge tone={s.status === 'live' ? 'red' : s.status === 'ended' ? 'neutral' : 'gold'}>
                    {s.status === 'live' && <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />}
                    {s.status}
                  </Badge>
                  <span className="text-xs text-muted inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> {s.viewer_count}
                  </span>
                </div>
                <h3 className="text-base font-bold text-ink">{s.title}</h3>
                <p className="text-xs text-muted flex-1">
                  Started {formatRelativeTime(s.started_at || s.created_at)}
                </p>
                <Link to={`/live/${s.id}`}>
                  <Button full size="sm" variant={s.status === 'live' ? 'primary' : 'outline'}>
                    <Video className="w-4 h-4" />
                    {s.status === 'live' ? 'Join live room' : 'Open room'}
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        )
      ) : classrooms.data.length === 0 ? (
        <EmptyState
          icon={Video}
          title="No classrooms created yet"
          description="Set up a classroom to group lessons, enrollments, and live sessions."
          action={<Button onClick={() => setCreateOpen(true)}>Create classroom</Button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 gap-5">
          {classrooms.data.map((cls) => {
            const enrolled = enrolledIds.has(cls.id)
            const isOwner = user?.id === cls.teacher_id
            return (
              <Card key={cls.id} className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Badge tone="brand">{cls.education_level}</Badge>
                    <Badge>{cls.subject}</Badge>
                  </div>
                  <span className="text-xs font-bold text-gold">
                    {cls.is_paid ? formatGHS(cls.price_cedis) : 'Free'}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-ink">{cls.title}</h3>
                {cls.description && <p className="text-sm text-muted flex-1">{cls.description}</p>}
                <div className="flex items-center gap-2 pt-2 border-t border-line">
                  {isOwner ? (
                    <Button size="sm" onClick={() => setSessionModal(cls)}>
                      <Radio className="w-4 h-4" /> Go live
                    </Button>
                  ) : enrolled ? (
                    <Badge tone="green">Enrolled</Badge>
                  ) : (
                    <Button size="sm" onClick={() => handleEnroll(cls)}>Enroll</Button>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create classroom">
        <form onSubmit={handleCreateClassroom} className="space-y-4">
          <div>
            <Label htmlFor="clt">Title</Label>
            <Input id="clt" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="cls">Subject</Label>
              <Input id="cls" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} required />
            </div>
            <div>
              <Label htmlFor="cll">Level</Label>
              <Select id="cll" value={form.education_level} onChange={(e) => setForm({ ...form, education_level: e.target.value })}>
                <option value="JHS">JHS</option>
                <option value="SHS">SHS</option>
                <option value="UNIVERSITY">UNIVERSITY</option>
                <option value="OTHER">OTHER</option>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="cld">Description</Label>
            <Textarea id="cld" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="clp">Price in GHS (0 for free)</Label>
            <Input id="clp" type="number" step="0.01" min="0" value={form.price_cedis} onChange={(e) => setForm({ ...form, price_cedis: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Create</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(sessionModal)} onClose={() => setSessionModal(null)} title="Start live session" subtitle={sessionModal?.title}>
        <form onSubmit={handleStartSession} className="space-y-4">
          <div>
            <Label htmlFor="stitle">Session title</Label>
            <Input id="stitle" value={sessionTitle} onChange={(e) => setSessionTitle(e.target.value)} placeholder="Topic for this session" required />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSessionModal(null)}>Cancel</Button>
            <Button type="submit" loading={busy}><Radio className="w-4 h-4" /> Start live</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
