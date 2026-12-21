import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Circle, FileText, Plus, Video } from 'lucide-react'
import { api } from '../lib/api'
import type { Course, CourseProgress, Lesson } from '../lib/types'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  MarkdownView,
  Modal,
  ProgressBar,
  Select,
  Textarea,
} from '../components/ui'
import { cn, formatGHS } from '../lib/utils'

export function CourseDetailPage() {
  const { id } = useParams<{ id: string }>()
  const { user, dataSaver } = useAuth()
  const { success, error: showError } = useToast()

  const [course, setCourse] = useState<Course | null>(null)
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [progress, setProgress] = useState<CourseProgress[]>([])
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [lessonModal, setLessonModal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    title: '',
    content_type: 'text',
    content_markdown: '',
    video_url: '',
    video_low_url: '',
  })

  const load = async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    const [cRes, lRes, pRes] = await Promise.all([
      api.get<Course>('courses', id),
      api.list<Lesson>('lessons', { limit: 200 }),
      user ? api.list<CourseProgress>('course_progress', { userId: user.id, limit: 200 }) : Promise.resolve({ ok: true, data: [] as CourseProgress[] }),
    ])
    setLoading(false)
    if (!cRes.ok || !cRes.data) {
      setError(cRes.error ?? 'Course not found')
      return
    }
    setCourse(cRes.data)
    const courseLessons = (lRes.data ?? [])
      .filter((l) => l.course_id === id)
      .sort((a, b) => Number(a.order) - Number(b.order))
    setLessons(courseLessons)
    if (courseLessons.length && !activeLessonId) setActiveLessonId(courseLessons[0].id)
    setProgress((pRes.data ?? []).filter((p) => p.course_id === id))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user?.id])

  const activeLesson = lessons.find((l) => l.id === activeLessonId) ?? lessons[0] ?? null
  const completedIds = new Set(progress.filter((p) => Number(p.completed) === 1).map((p) => p.lesson_id))
  const completionPct = lessons.length ? Math.round((completedIds.size / lessons.length) * 100) : 0

  const toggleComplete = async (lesson: Lesson) => {
    if (!user || !course) return showError('Sign in to track lesson progress.')
    const existing = progress.find((p) => p.lesson_id === lesson.id)
    if (existing) {
      const nextVal = Number(existing.completed) === 1 ? 0 : 1
      const res = await api.update<CourseProgress>('course_progress', existing.id, { completed: nextVal })
      if (!res.ok) return showError(res.error ?? 'Could not update progress.')
      setProgress((prev) => prev.map((p) => (p.id === existing.id ? { ...p, completed: nextVal } : p)))
    } else {
      const res = await api.create<CourseProgress>('course_progress', {
        user_id: user.id,
        course_id: course.id,
        lesson_id: lesson.id,
        completed: 1,
      })
      if (!res.ok || !res.data) return showError(res.error ?? 'Could not save progress.')
      setProgress((prev) => [...prev, res.data!])
    }
    success('Progress saved')
  }

  const handleAddLesson = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!course || !form.title.trim()) return
    setBusy(true)
    const res = await api.create<Lesson>('lessons', {
      course_id: course.id,
      classroom_id: course.classroom_id ?? null,
      title: form.title.trim(),
      content_type: form.content_type,
      content_markdown: form.content_markdown || null,
      video_url: form.video_url.trim() || null,
      video_low_url: form.video_low_url.trim() || null,
      order: lessons.length + 1,
    })
    setBusy(false)
    if (!res.ok || !res.data) return showError(res.error ?? 'Failed to add lesson.')
    success('Lesson added')
    setLessonModal(false)
    setForm({ title: '', content_type: 'text', content_markdown: '', video_url: '', video_low_url: '' })
    setLessons((prev) => [...prev, res.data!])
    setActiveLessonId(res.data.id)
  }

  if (loading) return <LoadingState label="Loading course…" />
  if (error || !course) return <ErrorState message={error ?? 'Course not found'} onRetry={load} />

  const activeVideo = dataSaver && activeLesson?.video_low_url ? activeLesson.video_low_url : activeLesson?.video_url

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/courses" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeft className="w-4 h-4" /> Back to courses
        </Link>
        <Button size="sm" onClick={() => setLessonModal(true)}>
          <Plus className="w-4 h-4" /> Add lesson
        </Button>
      </div>

      <Card className="p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Badge tone="brand">{course.education_level}</Badge>
            <Badge>{course.subject}</Badge>
          </div>
          <span className="text-sm font-bold text-gold">
            {course.price_cedis > 0 ? formatGHS(course.price_cedis) : 'Free'}
          </span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">{course.title}</h1>
        {course.description && <p className="text-sm text-muted max-w-3xl">{course.description}</p>}
        <div className="space-y-1.5 max-w-md pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted font-medium">Progress</span>
            <span className="font-bold text-ink">{completedIds.size} / {lessons.length} lessons ({completionPct}%)</span>
          </div>
          <ProgressBar value={completionPct} />
        </div>
      </Card>

      {lessons.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No lessons added yet"
          description="Add markdown notes or video lessons to populate this course syllabus."
          action={<Button onClick={() => setLessonModal(true)}><Plus className="w-4 h-4" /> Add first lesson</Button>}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted px-1 mb-2">
              Lessons ({lessons.length})
            </h2>
            {lessons.map((les, idx) => {
              const done = completedIds.has(les.id)
              const selected = activeLesson?.id === les.id
              return (
                <button
                  key={les.id}
                  onClick={() => setActiveLessonId(les.id)}
                  className={cn(
                    'w-full text-left p-3.5 rounded-xl border transition-all flex items-start gap-3',
                    selected
                      ? 'bg-brand-soft border-brand/40 text-ink'
                      : 'bg-surface border-line hover:bg-surface2 text-ink'
                  )}
                >
                  {done ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-accent shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-4 h-4 text-muted shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold leading-snug">{idx + 1}. {les.title}</p>
                    <p className="text-[11px] text-muted mt-0.5 inline-flex items-center gap-1 capitalize">
                      {les.content_type === 'video' ? <Video className="w-3 h-3" /> : <FileText className="w-3 h-3" />}
                      {les.content_type}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>

          <div className="lg:col-span-8">
            {activeLesson && (
              <Card className="p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
                  <div>
                    <Badge tone="brand" className="mb-2 capitalize">{activeLesson.content_type}</Badge>
                    <h2 className="text-xl font-bold text-ink">{activeLesson.title}</h2>
                  </div>
                  <Button
                    size="sm"
                    variant={completedIds.has(activeLesson.id) ? 'secondary' : 'primary'}
                    onClick={() => toggleComplete(activeLesson)}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {completedIds.has(activeLesson.id) ? 'Completed' : 'Mark complete'}
                  </Button>
                </div>

                {activeVideo && (
                  <div className="rounded-xl overflow-hidden border border-line bg-[#0c1118]">
                    <video src={activeVideo} controls className="w-full max-h-[380px]" preload="metadata" />
                  </div>
                )}

                {activeLesson.content_markdown ? (
                  <MarkdownView text={activeLesson.content_markdown} />
                ) : !activeVideo ? (
                  <p className="text-sm text-muted py-6">No content provided for this lesson yet.</p>
                ) : null}
              </Card>
            )}
          </div>
        </div>
      )}

      <Modal open={lessonModal} onClose={() => setLessonModal(false)} title="Add lesson">
        <form onSubmit={handleAddLesson} className="space-y-4">
          <div>
            <Label htmlFor="lt">Lesson title</Label>
            <Input id="lt" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <Label htmlFor="ltype">Content type</Label>
            <Select id="ltype" value={form.content_type} onChange={(e) => setForm({ ...form, content_type: e.target.value })}>
              <option value="text">Text / Markdown</option>
              <option value="video">Video</option>
              <option value="slides">Slides</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="lmd">Notes (Markdown)</Label>
            <Textarea id="lmd" rows={6} value={form.content_markdown} onChange={(e) => setForm({ ...form, content_markdown: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="lv">Video URL (optional)</Label>
            <Input id="lv" type="url" value={form.video_url} onChange={(e) => setForm({ ...form, video_url: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="lvl">Low-bandwidth video URL (optional)</Label>
            <Input id="lvl" type="url" value={form.video_low_url} onChange={(e) => setForm({ ...form, video_low_url: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setLessonModal(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Save lesson</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
