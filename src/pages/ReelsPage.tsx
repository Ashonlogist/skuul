import { useMemo, useState } from 'react'
import { ChevronDown, ChevronUp, Flag, Heart, MessageCircle, PlayCircle, Plus, Send, UserPlus } from 'lucide-react'
import { api } from '../lib/api'
import type { Reel, ReelComment } from '../lib/types'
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
import { formatRelativeTime } from '../lib/utils'

export function ReelsPage() {
  const { user, dataSaver } = useAuth()
  const { success, error: showError } = useToast()

  const reels = useApiList<Reel>('reels', { limit: 100 })
  const comments = useApiList<ReelComment>('reel_comments', { limit: 200 })

  const [index, setIndex] = useState(0)
  const [levelFilter, setLevelFilter] = useState('ALL')
  const [commentBody, setCommentBody] = useState('')
  const [publishOpen, setPublishOpen] = useState(false)
  const [reportOpen, setReportOpen] = useState(false)
  const [reportReason, setReportReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    title: '',
    description: '',
    subject: '',
    education_level: 'SHS',
    video_url: '',
    video_low_url: '',
    thumb_url: '',
    duration_sec: '60',
  })

  const filtered = useMemo(
    () => reels.data.filter((r) => levelFilter === 'ALL' || r.education_level === levelFilter),
    [reels.data, levelFilter]
  )
  const current = filtered[Math.min(index, Math.max(0, filtered.length - 1))] ?? null
  const currentComments = useMemo(
    () => (current ? comments.data.filter((c) => c.reel_id === current.id) : []),
    [comments.data, current]
  )

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to publish a reel.')
    setBusy(true)
    const res = await api.create<Reel>('reels', {
      user_id: user.id,
      title: form.title.trim(),
      description: form.description.trim() || null,
      subject: form.subject.trim() || null,
      education_level: form.education_level,
      video_url: form.video_url.trim() || null,
      video_low_url: form.video_low_url.trim() || null,
      thumb_url: form.thumb_url.trim() || null,
      duration_sec: Number(form.duration_sec) || null,
      moderation_status: 'approved',
      reported: 0,
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Failed to publish reel.')
    success('Reel published!')
    setPublishOpen(false)
    setForm({ title: '', description: '', subject: '', education_level: 'SHS', video_url: '', video_low_url: '', thumb_url: '', duration_sec: '60' })
    reels.refresh()
  }

  const handleEngage = async (eventType: 'like' | 'view' | 'share') => {
    if (!user || !current) return showError('Sign in to interact with reels.')
    const res = await api.create('engagement_events', {
      user_id: user.id,
      target_type: 'reel',
      target_id: current.id,
      event_type: eventType,
    })
    if (res.ok) success(eventType === 'like' ? 'Liked reel' : 'Engagement recorded')
    else showError(res.error ?? 'Failed to save interaction')
  }

  const handleFollow = async () => {
    if (!user || !current) return showError('Sign in to follow creators.')
    const res = await api.create('follows', {
      follower_id: user.id,
      following_id: current.user_id,
      kind: 'creator',
    })
    if (res.ok) success('Following creator!')
    else showError(res.error ?? 'Could not follow creator.')
  }

  const handleComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !current || !commentBody.trim()) return
    const res = await api.create<ReelComment>('reel_comments', {
      reel_id: current.id,
      user_id: user.id,
      body: commentBody.trim(),
    })
    if (!res.ok || !res.data) return showError(res.error ?? 'Could not post comment.')
    comments.setData((prev) => [...prev, res.data!])
    setCommentBody('')
  }

  const handleReport = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !current || !reportReason.trim()) return
    const res = await api.create('reports', {
      reporter_id: user.id,
      target_type: 'reel',
      target_id: current.id,
      reason: reportReason.trim(),
      status: 'pending',
    })
    if (!res.ok) return showError(res.error ?? 'Could not submit report.')
    await api.update('reels', current.id, { reported: 1 })
    success('Report submitted for review.')
    setReportOpen(false)
    setReportReason('')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Short Video"
        title="Reels"
        description="Bite-sized student & teacher micro-lessons."
        actions={
          <>
            <Select value={levelFilter} onChange={(e) => { setLevelFilter(e.target.value); setIndex(0) }} className="w-36 py-2">
              <option value="ALL">All levels</option>
              <option value="JHS">JHS</option>
              <option value="SHS">SHS</option>
              <option value="UNIVERSITY">University</option>
            </Select>
            <Button size="sm" onClick={() => setPublishOpen(true)}>
              <Plus className="w-4 h-4" /> Publish reel
            </Button>
          </>
        }
      />

      {reels.loading ? (
        <LoadingState label="Loading reels…" />
      ) : reels.error ? (
        <ErrorState message={reels.error} onRetry={reels.refresh} />
      ) : !current ? (
        <EmptyState
          icon={PlayCircle}
          title="No reels published yet"
          description="Publish the first short educational video link to start the feed."
          action={<Button onClick={() => setPublishOpen(true)}><Plus className="w-4 h-4" /> Publish reel</Button>}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Reel Stage */}
          <div className="lg:col-span-7 flex flex-col items-center gap-4">
            <Card className="w-full max-w-md p-0 overflow-hidden bg-[#0c1118] text-white border-line">
              <div className="aspect-[9/13] relative flex items-center justify-center bg-[#0c1118]">
                {(dataSaver && current.video_low_url ? current.video_low_url : current.video_url) ? (
                  <video
                    key={current.id}
                    src={dataSaver && current.video_low_url ? current.video_low_url : current.video_url!}
                    poster={current.thumb_url || undefined}
                    controls
                    className="w-full h-full object-contain"
                  />
                ) : current.thumb_url ? (
                  <img src={current.thumb_url} alt={current.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="p-8 text-center space-y-3">
                    <PlayCircle className="w-12 h-12 mx-auto text-white/40" />
                    <p className="text-sm font-semibold">{current.title}</p>
                    <p className="text-xs text-white/60">No video file URL attached to this reel.</p>
                  </div>
                )}
              </div>
              <div className="p-4 space-y-3 bg-surface text-ink border-t border-line">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-1.5 mb-1">
                      {current.education_level && <Badge tone="brand">{current.education_level}</Badge>}
                      {current.subject && <Badge>{current.subject}</Badge>}
                    </div>
                    <h2 className="text-base font-bold text-ink">{current.title}</h2>
                    {current.description && <p className="text-xs text-muted mt-1">{current.description}</p>}
                  </div>
                  <div className="flex flex-col gap-1">
                    <button
                      onClick={() => setIndex((i) => Math.max(0, i - 1))}
                      disabled={index <= 0}
                      className="w-8 h-8 rounded-lg border border-line flex items-center justify-center disabled:opacity-30 hover:bg-surface2"
                      aria-label="Previous reel"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setIndex((i) => Math.min(filtered.length - 1, i + 1))}
                      disabled={index >= filtered.length - 1}
                      className="w-8 h-8 rounded-lg border border-line flex items-center justify-center disabled:opacity-30 hover:bg-surface2"
                      aria-label="Next reel"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-line">
                  <Button size="xs" variant="outline" onClick={() => handleEngage('like')}>
                    <Heart className="w-3.5 h-3.5" /> Like
                  </Button>
                  <Button size="xs" variant="outline" onClick={handleFollow}>
                    <UserPlus className="w-3.5 h-3.5" /> Follow
                  </Button>
                  <Button size="xs" variant="ghost" onClick={() => setReportOpen(true)}>
                    <Flag className="w-3.5 h-3.5" /> Report
                  </Button>
                  <span className="ml-auto text-[11px] text-muted">
                    {index + 1} / {filtered.length}
                  </span>
                </div>
              </div>
            </Card>
          </div>

          {/* Comments */}
          <Card className="lg:col-span-5 space-y-4">
            <h3 className="text-sm font-bold text-ink inline-flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-brand" /> Comments ({currentComments.length})
            </h3>
            <div className="space-y-3 max-h-[380px] overflow-y-auto">
              {currentComments.length === 0 ? (
                <p className="text-xs text-muted py-4">No comments yet. Start the discussion.</p>
              ) : (
                currentComments.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-surface2 space-y-1">
                    <p className="text-xs text-ink">{c.body}</p>
                    <p className="text-[10px] text-muted">{formatRelativeTime(c.created_at)}</p>
                  </div>
                ))
              )}
            </div>
            <form onSubmit={handleComment} className="flex gap-2">
              <Input
                placeholder={user ? 'Add a comment…' : 'Sign in to comment'}
                value={commentBody}
                onChange={(e) => setCommentBody(e.target.value)}
                disabled={!user}
              />
              <Button size="sm" type="submit" disabled={!user || !commentBody.trim()}>
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </Card>
        </div>
      )}

      <Modal open={publishOpen} onClose={() => setPublishOpen(false)} title="Publish reel">
        <form onSubmit={handlePublish} className="space-y-4">
          <div>
            <Label htmlFor="rt">Title</Label>
            <Input id="rt" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="rs">Subject</Label>
              <Input id="rs" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="rl">Level</Label>
              <Select id="rl" value={form.education_level} onChange={(e) => setForm({ ...form, education_level: e.target.value })}>
                <option value="JHS">JHS</option>
                <option value="SHS">SHS</option>
                <option value="UNIVERSITY">UNIVERSITY</option>
              </Select>
            </div>
          </div>
          <div>
            <Label htmlFor="rd">Description</Label>
            <Textarea id="rd" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="rv">Video URL</Label>
            <Input id="rv" type="url" value={form.video_url} onChange={(e) => setForm({ ...form, video_url: e.target.value })} />
          </div>
          <div>
            <Label htmlFor="rvl">Low-data video URL (optional)</Label>
            <Input id="rvl" type="url" value={form.video_low_url} onChange={(e) => setForm({ ...form, video_low_url: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setPublishOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Publish</Button>
          </div>
        </form>
      </Modal>

      <Modal open={reportOpen} onClose={() => setReportOpen(false)} title="Report reel">
        <form onSubmit={handleReport} className="space-y-4">
          <div>
            <Label htmlFor="rr">Reason</Label>
            <Textarea id="rr" rows={3} value={reportReason} onChange={(e) => setReportReason(e.target.value)} required />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setReportOpen(false)}>Cancel</Button>
            <Button type="submit" variant="danger">Submit report</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
