import { useState } from 'react'
import { FileText, Plus, UserPlus } from 'lucide-react'
import { api } from '../lib/api'
import type { LongFormPost } from '../lib/types'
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
  MarkdownView,
  Modal,
  PageHeader,
  Textarea,
} from '../components/ui'
import { formatDate } from '../lib/utils'

export function PostsPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const { data: posts, loading, error, refresh } = useApiList<LongFormPost>('long_form_posts', { limit: 100 })

  const [selected, setSelected] = useState<LongFormPost | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ title: '', body_markdown: '', draft: false })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to publish a post.')
    setBusy(true)
    const res = await api.create<LongFormPost>('long_form_posts', {
      user_id: user.id,
      title: form.title.trim(),
      body_markdown: form.body_markdown.trim(),
      draft: form.draft ? 1 : 0,
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Could not save post.')
    success(form.draft ? 'Draft saved' : 'Post published!')
    setCreateOpen(false)
    setForm({ title: '', body_markdown: '', draft: false })
    refresh()
  }

  const handleSubscribe = async (authorId: string) => {
    if (!user) return showError('Sign in to subscribe.')
    const res = await api.create('post_subscriptions', { subscriber_id: user.id, author_id: authorId })
    if (res.ok) success('Subscribed to author!')
    else showError(res.error ?? 'Subscription failed.')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Publishing"
        title="Guides & Long-form Posts"
        description="In-depth essays, study blueprints, and subject explainers."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> Write post
          </Button>
        }
      />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : posts.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No posts published yet"
          description="Share a revision guide or academic essay in markdown."
          action={<Button onClick={() => setCreateOpen(true)}>Write first post</Button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 gap-5">
          {posts.map((p) => (
            <Card key={p.id} hover onClick={() => setSelected(p)} className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <Badge tone={Number(p.draft) ? 'gold' : 'green'}>{Number(p.draft) ? 'Draft' : 'Published'}</Badge>
                <span className="text-[11px] text-muted">{formatDate(p.created_at)}</span>
              </div>
              <h3 className="text-lg font-bold text-ink">{p.title}</h3>
              <p className="text-xs text-muted line-clamp-3 flex-1">{p.body_markdown}</p>
            </Card>
          ))}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Write post" maxWidth="max-w-2xl">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label>Title</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <Label>Body (markdown)</Label>
            <Textarea rows={10} value={form.body_markdown} onChange={(e) => setForm({ ...form, body_markdown: e.target.value })} required />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-ink">
            <input type="checkbox" checked={form.draft} onChange={(e) => setForm({ ...form, draft: e.target.checked })} />
            Save as draft
          </label>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>{form.draft ? 'Save draft' : 'Publish'}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(selected)} onClose={() => setSelected(null)} title={selected?.title || ''} subtitle={selected ? formatDate(selected.created_at) : ''} maxWidth="max-w-2xl">
        {selected && (
          <div className="space-y-4">
            <MarkdownView text={selected.body_markdown} />
            <div className="pt-4 border-t border-line flex justify-end">
              <Button size="sm" variant="outline" onClick={() => handleSubscribe(selected.user_id)}>
                <UserPlus className="w-4 h-4" /> Subscribe to author
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
