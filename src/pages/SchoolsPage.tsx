import { useMemo, useState } from 'react'
import { CheckCircle2, MapPin, Plus, School as SchoolIcon, Search } from 'lucide-react'
import { api } from '../lib/api'
import type { School } from '../lib/types'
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
import { parseJsonArray } from '../lib/utils'

export function SchoolsPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const { data: schools, loading, error, refresh } = useApiList<School>('schools', { limit: 100 })

  const [search, setSearch] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [claimSchool, setClaimSchool] = useState<School | null>(null)
  const [proofNote, setProofNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ name: '', short_name: '', city: '', region: '', levels: 'SHS', description: '' })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return schools.filter((s) => !q || `${s.name} ${s.short_name || ''} ${s.city || ''} ${s.region || ''}`.toLowerCase().includes(q))
  }, [schools, search])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to add a school.')
    setBusy(true)
    const levels = form.levels.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)
    const res = await api.create<School>('schools', {
      name: form.name.trim(),
      short_name: form.short_name.trim() || null,
      city: form.city.trim() || null,
      region: form.region.trim() || null,
      levels: JSON.stringify(levels),
      description: form.description.trim() || null,
      verification_tier: 'community',
      official_badge: 0,
      merch_enabled: 0,
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Could not add school.')
    success('School added!')
    setCreateOpen(false)
    setForm({ name: '', short_name: '', city: '', region: '', levels: 'SHS', description: '' })
    refresh()
  }

  const handleJoin = async (s: School) => {
    if (!user) return showError('Sign in to apply to a school.')
    const res = await api.create('school_join_applications', {
      school_id: s.id,
      user_id: user.id,
      status: 'pending',
    })
    if (res.ok) success(`Join application submitted to ${s.name}.`)
    else showError(res.error ?? 'Application failed.')
  }

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !claimSchool) return
    setBusy(true)
    const res = await api.create('school_claims', {
      school_id: claimSchool.id,
      claimant_user_id: user.id,
      proof_note: proofNote.trim(),
      evidence_type: 'admin_diligence',
      status: 'pending',
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Claim failed.')
    success('Claim submitted for admin review.')
    setClaimSchool(null)
    setProofNote('')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Directory"
        title="Schools"
        description="Find JHS, SHS, and university campuses, apply to join, or submit a school ownership claim."
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="w-4 h-4" /> Add school
          </Button>
        }
      />

      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
        <Input placeholder="Search school, city, or region…" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-10" />
      </div>

      {loading ? (
        <LoadingState label="Loading schools…" />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SchoolIcon}
          title="No schools listed yet"
          description="Add your school to the directory so students and clubs can connect."
          action={<Button onClick={() => setCreateOpen(true)}>Add school</Button>}
        />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((s) => {
            const levels = parseJsonArray<string>(s.levels)
            return (
              <Card key={s.id} className="flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {levels.map((lv) => (
                      <Badge key={lv} tone="brand">{lv}</Badge>
                    ))}
                  </div>
                  {Boolean(s.official_badge) && (
                    <Badge tone="green"><CheckCircle2 className="w-3 h-3" /> Official</Badge>
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-ink">{s.name}</h3>
                  {(s.city || s.region) && (
                    <p className="text-xs text-muted inline-flex items-center gap-1 mt-1">
                      <MapPin className="w-3 h-3" /> {[s.city, s.region].filter(Boolean).join(', ')}
                    </p>
                  )}
                </div>
                {s.description && <p className="text-xs text-muted flex-1">{s.description}</p>}
                <div className="flex items-center gap-2 pt-2 border-t border-line">
                  <Button size="xs" onClick={() => handleJoin(s)}>Apply to join</Button>
                  <Button size="xs" variant="outline" onClick={() => setClaimSchool(s)}>Claim school</Button>
                </div>
              </Card>
            )
          })}
        </div>
      )}

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add school">
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <Label>Official name</Label>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Short name</Label>
              <Input value={form.short_name} onChange={(e) => setForm({ ...form, short_name: e.target.value })} />
            </div>
            <div>
              <Label>Levels (comma-sep)</Label>
              <Input value={form.levels} onChange={(e) => setForm({ ...form, levels: e.target.value })} placeholder="SHS, UNIVERSITY" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>City</Label>
              <Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
            </div>
            <div>
              <Label>Region</Label>
              <Input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Save school</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(claimSchool)} onClose={() => setClaimSchool(null)} title="Claim school ownership" subtitle={claimSchool?.name}>
        <form onSubmit={handleClaim} className="space-y-4">
          <div>
            <Label>Verification note / evidence</Label>
            <Textarea rows={3} value={proofNote} onChange={(e) => setProofNote(e.target.value)} placeholder="Describe your role and how admins can verify…" required />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setClaimSchool(null)}>Cancel</Button>
            <Button type="submit" loading={busy}>Submit claim</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
