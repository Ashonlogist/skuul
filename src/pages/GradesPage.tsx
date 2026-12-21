import { useState } from 'react'
import { Award, Plus, Trash2 } from 'lucide-react'
import { api } from '../lib/api'
import type { Grade } from '../lib/types'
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
  StatCard,
} from '../components/ui'
import { calcWASSCEGrade, computeGPA, computeWASSCEAggregate } from '../lib/utils'

export function GradesPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const grades = useApiList<Grade>('grades', user ? { userId: user.id, limit: 200 } : undefined, Boolean(user))

  const [addOpen, setAddOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({ score: '', max_score: '100', term: 'Term 1', academic_year: '2026/2027' })

  const gpa = computeGPA(grades.data)
  const agg = computeWASSCEAggregate(grades.data)

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to track grades.')
    const score = Number(form.score)
    const maxScore = Number(form.max_score) || 100
    const pct = maxScore > 0 ? (score / maxScore) * 100 : 0
    const letter = calcWASSCEGrade(pct).letter
    setBusy(true)
    const res = await api.create<Grade>('grades', {
      user_id: user.id,
      score,
      max_score: maxScore,
      grade_letter: letter,
      term: form.term.trim() || null,
      academic_year: form.academic_year.trim() || null,
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Could not save grade.')
    success('Grade recorded')
    setAddOpen(false)
    setForm({ score: '', max_score: '100', term: form.term, academic_year: form.academic_year })
    grades.refresh()
  }

  const handleDelete = async (id: string) => {
    const res = await api.remove('grades', id)
    if (!res.ok) return showError(res.error ?? 'Could not delete grade.')
    grades.setData((prev) => prev.filter((g) => g.id !== id))
    success('Grade removed')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Academics"
        title="Grades & GPA"
        description="Log scores to calculate your WASSCE best-six aggregate and university GPA."
        actions={
          <Button onClick={() => setAddOpen(true)} disabled={!user}>
            <Plus className="w-4 h-4" /> Record grade
          </Button>
        }
      />

      {!user ? (
        <EmptyState icon={Award} title="Sign in to track grades" description="Your scores, aggregate, and GPA calculations are stored privately per user." />
      ) : grades.loading ? (
        <LoadingState />
      ) : grades.error ? (
        <ErrorState message={grades.error} onRetry={grades.refresh} />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <StatCard label="Recorded scores" value={grades.data.length} icon={Award} tone="brand" />
            <StatCard label="Computed GPA (4.0)" value={grades.data.length ? gpa.toFixed(2) : '—'} icon={Award} tone="green" />
            <StatCard label="WASSCE Best-6 Agg" value={agg !== null ? agg : '—'} hint="Lower is stronger (6 = best)" icon={Award} tone="gold" />
          </div>

          {grades.data.length === 0 ? (
            <EmptyState icon={Award} title="No grades recorded yet" description="Add your exam or coursework scores to start tracking progress." action={<Button onClick={() => setAddOpen(true)}>Add first grade</Button>} />
          ) : (
            <Card className="p-0 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-surface2 text-xs text-muted uppercase">
                    <tr>
                      <th className="px-4 py-3 text-left">Term</th>
                      <th className="px-4 py-3 text-left">Year</th>
                      <th className="px-4 py-3 text-right">Score</th>
                      <th className="px-4 py-3 text-center">Grade</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {grades.data.map((g) => (
                      <tr key={g.id}>
                        <td className="px-4 py-3 font-medium text-ink">{g.term || '—'}</td>
                        <td className="px-4 py-3 text-muted">{g.academic_year || '—'}</td>
                        <td className="px-4 py-3 text-right font-mono">{g.score} / {g.max_score}</td>
                        <td className="px-4 py-3 text-center"><Badge tone="brand">{g.grade_letter || '—'}</Badge></td>
                        <td className="px-4 py-3 text-right">
                          <button onClick={() => handleDelete(g.id)} className="text-muted hover:text-red-500 p-1" aria-label="Delete grade">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Record grade">
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Score</Label><Input type="number" step="0.1" value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} required /></div>
            <div><Label>Max score</Label><Input type="number" step="0.1" value={form.max_score} onChange={(e) => setForm({ ...form, max_score: e.target.value })} required /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label>Term / Semester</Label><Input value={form.term} onChange={(e) => setForm({ ...form, term: e.target.value })} /></div>
            <div><Label>Academic year</Label><Input value={form.academic_year} onChange={(e) => setForm({ ...form, academic_year: e.target.value })} /></div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Save grade</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
