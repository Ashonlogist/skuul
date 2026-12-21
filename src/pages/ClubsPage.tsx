import { useMemo, useState } from 'react'
import { Plus, Send, Users } from 'lucide-react'
import { api } from '../lib/api'
import type { Club, ClubMembership, ClubPost } from '../lib/types'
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
  Textarea,
} from '../components/ui'
import { formatRelativeTime, nowIso } from '../lib/utils'

export function ClubsPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const clubs = useApiList<Club>('clubs', { limit: 100 })
  const memberships = useApiList<ClubMembership>('club_memberships', user ? { userId: user.id, limit: 100 } : undefined, Boolean(user))
  const posts = useApiList<ClubPost>('club_posts', { limit: 200 })

  const [activeClub, setActiveClub] = useState<Club | null>(null)
  const [postBody, setPostBody] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ name: '', description: '' })

  const joinedIds = new Set(memberships.data.map((m) => m.club_id))
  const clubPosts = useMemo(
    () => (activeClub ? posts.data.filter((p) => p.club_id === activeClub.id) : []),
    [posts.data, activeClub]
  )

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to create a club.')
    setBusy(true)
    const res = await api.create<Club>('clubs', {
      name: form.name.trim(),
      description: form.description.trim(),
      creator_id: user.id,
      school_id: user.school_id ?? null,
      affiliation_status: 'independent',
    })
    setBusy(false)
    if (!res.ok || !res.data) return showError(res.error ?? 'Could not create club.')
    await api.create('club_memberships', { club_id: res.data.id, user_id: user.id, role: 'owner', joined_at: nowIso() })
    success('Club created!')
    setCreateOpen(false)
    setForm({ name: '', description: '' })
    clubs.refresh()
    memberships.refresh()
  }

  const handleJoin = async (club: Club) => {
    if (!user) return showError('Sign in to join clubs.')
    const res = await api.create<ClubMembership>('club_memberships', {
      club_id: club.id,
      user_id: user.id,
      role: 'member',
      joined_at: nowIso(),
    })
    if (!res.ok || !res.data) return showError(res.error ?? 'Could not join club.')
    memberships.setData((prev) => [...prev, res.data!])
    success(`Joined ${club.name}`)
  }

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !activeClub || !postBody.trim()) return
    const res = await api.create<ClubPost>('club_posts', {
      club_id: activeClub.id,
      user_id: user.id,
      body: postBody.trim(),
    })
    if (!res.ok || !res.data) return showError(res.error ?? 'Failed to publish post.')
    posts.setData((prev) => [res.data!, ...prev])
    setPostBody('')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Community"
        title="Student Clubs"
        description="Join subject clubs, debate societies, and study circles."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> New club
          </Button>
        }
      />

      {clubs.loading ? (
        <LoadingState label="Loading clubs…" />
      ) : clubs.error ? (
        <ErrorState message={clubs.error} onRetry={clubs.refresh} />
      ) : clubs.data.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No clubs yet"
          description="Start a study club around your favourite subject or campus."
          action={<Button onClick={() => setCreateOpen(true)}>Create club</Button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {clubs.data.map((cl) => {
            const joined = joinedIds.has(cl.id)
            return (
              <Card key={cl.id} className="flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <Badge tone="brand">{cl.affiliation_status}</Badge>
                  {joined && <Badge tone="green">Member</Badge>}
                </div>
                <h3 className="text-base font-bold text-ink">{cl.name}</h3>
                <p className="text-xs text-muted flex-1">{cl.description}</p>
                <div className="flex items-center gap-2 pt-2 border-t border-line">
                  {!joined && (
                    <Button size="xs" onClick={() => handleJoin(cl)}>Join</Button>
                  )}
                  <Button size="xs" variant="outline" onClick={() => setActiveClub(cl)}>
                    Open feed
                  </Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create club">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label>Club name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Create</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(activeClub)} onClose={() => setActiveClub(null)} title={activeClub?.name || 'Club'} subtitle={activeClub?.description} maxWidth="max-w-xl">
        <div className="space-y-4">
          <form onSubmit={handlePost} className="flex gap-2">
            <Input
              placeholder={user ? 'Share an update or study question…' : 'Sign in to post'}
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              disabled={!user}
            />
            <Button size="sm" type="submit" disabled={!user || !postBody.trim()}>
              <Send className="w-4 h-4" />
            </Button>
          </form>
          <div className="space-y-2.5 max-h-80 overflow-y-auto">
            {clubPosts.length === 0 ? (
              <p className="text-xs text-muted py-4 text-center">No posts in this club yet.</p>
            ) : (
              clubPosts.map((p) => (
                <div key={p.id} className="p-3.5 rounded-xl bg-surface2 space-y-1">
                  <p className="text-sm text-ink">{p.body}</p>
                  <p className="text-[10px] text-muted">{formatRelativeTime(p.created_at)}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>
    </div>
  )
}
