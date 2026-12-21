import { useState } from 'react'
import { Plus, Trophy } from 'lucide-react'
import { api } from '../lib/api'
import type { Competition, LeaderboardRow } from '../lib/types'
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
  Tabs,
  Textarea,
} from '../components/ui'
import { formatDate, nowIso } from '../lib/utils'

export function CompetitionsPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const [tab, setTab] = useState<'competitions' | 'leaderboards'>('competitions')
  const [createOpen, setCreateOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ title: '', description: '', start_date: '', end_date: '' })

  const comps = useApiList<Competition>('competitions', { limit: 100 })
  const boards = useApiList<LeaderboardRow>('leaderboards', { limit: 100 })

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to host a competition.')
    setBusy(true)
    const res = await api.create<Competition>('competitions', {
      title: form.title.trim(),
      description: form.description.trim() || null,
      creator_id: user.id,
      start_date: form.start_date || nowIso(),
      end_date: form.end_date || nowIso(),
      status: 'active',
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Could not create competition.')
    success('Competition created!')
    setCreateOpen(false)
    setForm({ title: '', description: '', start_date: '', end_date: '' })
    comps.refresh()
  }

  const handleEnter = async (c: Competition) => {
    if (!user) return showError('Sign in to enter.')
    const res = await api.create('competition_entries', {
      competition_id: c.id,
      user_id: user.id,
      school_id: user.school_id ?? null,
      answers: '{}',
      score: 0,
      submitted_at: nowIso(),
    })
    if (res.ok) success(`Entered ${c.title}!`)
    else showError(res.error ?? 'Could not enter competition.')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Challenges"
        title="Competitions & Leaderboards"
        description="Academic challenges and live rankings from the database."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> Host competition
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'competitions', label: 'Competitions', count: comps.data.length },
          { id: 'leaderboards', label: 'Leaderboards', count: boards.data.length },
        ]}
      />

      {comps.loading || boards.loading ? (
        <LoadingState />
      ) : comps.error || boards.error ? (
        <ErrorState message={(comps.error || boards.error)!} onRetry={() => { comps.refresh(); boards.refresh() }} />
      ) : tab === 'competitions' ? (
        comps.data.length === 0 ? (
          <EmptyState icon={Trophy} title="No competitions yet" description="Launch the first inter-school quiz or challenge." action={<Button onClick={() => setCreateOpen(true)}>Host competition</Button>} />
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {comps.data.map((c) => (
              <Card key={c.id} className="flex flex-col gap-3">
                <Badge tone={c.status === 'active' ? 'green' : 'neutral'} className="w-fit">{c.status}</Badge>
                <h3 className="text-base font-bold text-ink">{c.title}</h3>
                {c.description && <p className="text-xs text-muted flex-1">{c.description}</p>}
                <p className="text-[11px] text-muted">{formatDate(c.start_date)} – {formatDate(c.end_date)}</p>
                <Button size="sm" onClick={() => handleEnter(c)}>Enter challenge</Button>
              </Card>
            ))}
          </div>
        )
      ) : boards.data.length === 0 ? (
        <EmptyState icon={Trophy} title="No leaderboard entries yet" description="Leaderboard rankings will appear once entries are scored." />
      ) : (
        <Card className="p-0 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-surface2 text-xs text-muted uppercase">
                <tr>
                  <th className="px-4 py-3 text-left">Rank</th>
                  <th className="px-4 py-3 text-left">Scope</th>
                  <th className="px-4 py-3 text-left">Metric</th>
                  <th className="px-4 py-3 text-left">Period</th>
                  <th className="px-4 py-3 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {boards.data.map((row) => (
                  <tr key={row.id}>
                    <td className="px-4 py-3 font-bold text-ink">#{row.rank}</td>
                    <td className="px-4 py-3">{row.scope}</td>
                    <td className="px-4 py-3">{row.metric}</td>
                    <td className="px-4 py-3 text-muted">{row.period}</td>
                    <td className="px-4 py-3 text-right font-bold text-brand">{row.score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Host competition">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <Label>Title</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <Label>Description</Label>
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Start date</Label>
              <Input type="date" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} required />
            </div>
            <div>
              <Label>End date</Label>
              <Input type="date" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} required />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Create</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
