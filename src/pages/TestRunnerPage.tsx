import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Clock, Plus, XCircle } from 'lucide-react'
import { api } from '../lib/api'
import type { Test, TestAttempt, TestQuestion } from '../lib/types'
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
  Textarea,
} from '../components/ui'
import { cn, nowIso, parseJsonArray } from '../lib/utils'

export function TestRunnerPage() {
  const { id } = useParams<{ id: string }>()
  const { user } = useAuth()
  const { success, error: showError } = useToast()

  const [test, setTest] = useState<Test | null>(null)
  const [questions, setQuestions] = useState<TestQuestion[]>([])
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState<{ score: number; maxScore: number } | null>(null)
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [qModal, setQModal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [qForm, setQForm] = useState({
    question_markdown: '',
    optA: '',
    optB: '',
    optC: '',
    optD: '',
    correct_answer: '',
    solution_markdown: '',
    marks: '1',
  })

  const load = async () => {
    if (!id) return
    setLoading(true)
    setError(null)
    const [tRes, qRes] = await Promise.all([
      api.get<Test>('tests', id),
      api.list<TestQuestion>('test_questions', { limit: 200 }),
    ])
    setLoading(false)
    if (!tRes.ok || !tRes.data) {
      setError(tRes.error ?? 'Test not found')
      return
    }
    setTest(tRes.data)
    const list = (qRes.data ?? [])
      .filter((q) => q.test_id === id)
      .sort((a, b) => Number(a.order) - Number(b.order))
    setQuestions(list)
    if (list.length) setSecondsLeft(tRes.data.duration_minutes * 60)
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  useEffect(() => {
    if (secondsLeft === null || submitted || secondsLeft <= 0) return
    const timer = window.setInterval(() => setSecondsLeft((s) => (s && s > 0 ? s - 1 : 0)), 1000)
    return () => window.clearInterval(timer)
  }, [secondsLeft, submitted])

  const handleSubmit = async () => {
    if (!test || !questions.length) return
    let score = 0
    let maxScore = 0
    for (const q of questions) {
      const m = Number(q.marks) || 1
      maxScore += m
      if (answers[q.id] && answers[q.id] === q.correct_answer) score += m
    }
    setSubmitted({ score, maxScore })
    if (user) {
      const res = await api.create<TestAttempt>('test_attempts', {
        user_id: user.id,
        test_id: test.id,
        score,
        max_score: maxScore,
        answers: JSON.stringify(answers),
        submitted_at: nowIso(),
      })
      if (res.ok) success(`Submitted! Score: ${score} / ${maxScore}`)
      else showError(res.error ?? 'Score calculated, but could not save attempt.')
    } else {
      success(`Finished! Score: ${score} / ${maxScore}`)
    }
  }

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!test) return
    const options = [qForm.optA, qForm.optB, qForm.optC, qForm.optD].map((s) => s.trim()).filter(Boolean)
    if (!qForm.question_markdown.trim() || options.length < 2) {
      return showError('Provide a question and at least 2 options.')
    }
    setBusy(true)
    const res = await api.create<TestQuestion>('test_questions', {
      test_id: test.id,
      order: questions.length + 1,
      question_markdown: qForm.question_markdown.trim(),
      options: JSON.stringify(options),
      correct_answer: qForm.correct_answer.trim() || options[0],
      solution_markdown: qForm.solution_markdown.trim() || null,
      marks: Number(qForm.marks) || 1,
      kind: 'multiple_choice',
    })
    setBusy(false)
    if (!res.ok || !res.data) return showError(res.error ?? 'Could not add question.')
    await api.update('tests', test.id, { question_count: questions.length + 1 })
    setQuestions((prev) => [...prev, res.data!])
    setQForm({ question_markdown: '', optA: '', optB: '', optC: '', optD: '', correct_answer: '', solution_markdown: '', marks: '1' })
    setQModal(false)
    success('Question added')
  }

  const fmtTime = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`

  if (loading) return <LoadingState label="Loading test…" />
  if (error || !test) return <ErrorState message={error ?? 'Test not found'} onRetry={load} />

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/tests" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeft className="w-4 h-4" /> Back to exams
        </Link>
        <div className="flex items-center gap-2">
          {secondsLeft !== null && !submitted && (
            <Badge tone={secondsLeft < 60 ? 'red' : 'gold'}>
              <Clock className="w-3.5 h-3.5" /> {fmtTime(secondsLeft)}
            </Badge>
          )}
          <Button size="sm" variant="outline" onClick={() => setQModal(true)}>
            <Plus className="w-4 h-4" /> Add question
          </Button>
        </div>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <Badge tone="brand">{test.exam_type}</Badge>
          <Badge>{test.subject}</Badge>
          <Badge tone="gold">{test.education_level}</Badge>
        </div>
        <h1 className="text-2xl font-bold text-ink">{test.title}</h1>
        {submitted && (
          <div className="mt-4 p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-bold text-ink">Score: {submitted.score} / {submitted.maxScore}</p>
              <p className="text-xs text-muted">
                {submitted.maxScore > 0 ? Math.round((submitted.score / submitted.maxScore) * 100) : 0}% accuracy
              </p>
            </div>
            <Button size="sm" variant="outline" onClick={() => { setSubmitted(null); setAnswers({}); setSecondsLeft(test.duration_minutes * 60) }}>
              Retake
            </Button>
          </div>
        )}
      </Card>

      {questions.length === 0 ? (
        <EmptyState
          icon={Plus}
          title="No questions in this test yet"
          description="Add multiple-choice questions with worked solutions."
          action={<Button onClick={() => setQModal(true)}>Add first question</Button>}
        />
      ) : (
        <div className="space-y-4">
          {questions.map((q, idx) => {
            const opts = parseJsonArray<string>(q.options)
            const chosen = answers[q.id]
            const isCorrect = submitted && chosen === q.correct_answer
            return (
              <Card key={q.id} className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <span className="text-xs font-bold text-brand">Question {idx + 1}</span>
                    <MarkdownView text={q.question_markdown} className="mt-1" />
                  </div>
                  <Badge>{q.marks} mk</Badge>
                </div>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {opts.map((opt) => {
                    const selected = chosen === opt
                    const correctOpt = submitted && opt === q.correct_answer
                    const wrongOpt = submitted && selected && opt !== q.correct_answer
                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={Boolean(submitted)}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className={cn(
                          'text-left px-4 py-3 rounded-xl border text-sm font-medium transition-colors flex items-center justify-between gap-2',
                          correctOpt
                            ? 'bg-emerald-500/15 border-emerald-500 text-ink'
                            : wrongOpt
                              ? 'bg-red-500/15 border-red-500 text-ink'
                              : selected
                                ? 'bg-brand-soft border-brand text-ink'
                                : 'bg-bg border-line hover:bg-surface2 text-ink'
                        )}
                      >
                        <span>{opt}</span>
                        {correctOpt && <CheckCircle2 className="w-4 h-4 text-emerald-accent shrink-0" />}
                        {wrongOpt && <XCircle className="w-4 h-4 text-red-500 shrink-0" />}
                      </button>
                    )
                  })}
                </div>
                {submitted && q.solution_markdown && (
                  <div className="p-3.5 rounded-xl bg-surface2 border border-line text-xs">
                    <p className="font-bold text-ink mb-1">
                      {isCorrect ? 'Correct — explanation' : `Solution (Answer: ${q.correct_answer})`}
                    </p>
                    <MarkdownView text={q.solution_markdown} />
                  </div>
                )}
              </Card>
            )
          })}

          {!submitted && (
            <div className="flex justify-end">
              <Button size="lg" onClick={handleSubmit}>
                Submit test
              </Button>
            </div>
          )}
        </div>
      )}

      <Modal open={qModal} onClose={() => setQModal(false)} title="Add question">
        <form onSubmit={handleAddQuestion} className="space-y-3">
          <div>
            <Label>Question (markdown)</Label>
            <Textarea rows={3} value={qForm.question_markdown} onChange={(e) => setQForm({ ...qForm, question_markdown: e.target.value })} required />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <Input placeholder="Option A" value={qForm.optA} onChange={(e) => setQForm({ ...qForm, optA: e.target.value })} required />
            <Input placeholder="Option B" value={qForm.optB} onChange={(e) => setQForm({ ...qForm, optB: e.target.value })} required />
            <Input placeholder="Option C" value={qForm.optC} onChange={(e) => setQForm({ ...qForm, optC: e.target.value })} />
            <Input placeholder="Option D" value={qForm.optD} onChange={(e) => setQForm({ ...qForm, optD: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            <div className="col-span-2">
              <Label>Correct option (exact text)</Label>
              <Input value={qForm.correct_answer} onChange={(e) => setQForm({ ...qForm, correct_answer: e.target.value })} required />
            </div>
            <div>
              <Label>Marks</Label>
              <Input type="number" min="1" value={qForm.marks} onChange={(e) => setQForm({ ...qForm, marks: e.target.value })} />
            </div>
          </div>
          <div>
            <Label>Worked solution (optional)</Label>
            <Textarea rows={2} value={qForm.solution_markdown} onChange={(e) => setQForm({ ...qForm, solution_markdown: e.target.value })} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setQModal(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Save question</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
