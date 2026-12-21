import { useMemo, useState } from 'react'
import { MessageSquare, Plus, ThumbsUp, Send } from 'lucide-react'
import { api } from '../lib/api'
import type { QAAnswer, QAQuestion } from '../lib/types'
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
import { formatRelativeTime } from '../lib/utils'

export function QAPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const questions = useApiList<QAQuestion>('qa_questions', { limit: 100 })
  const answers = useApiList<QAAnswer>('qa_answers', { limit: 200 })

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [askOpen, setAskOpen] = useState(false)
  const [answerBody, setAnswerBody] = useState('')
  const [form, setForm] = useState({ subject: '', title: '', body_markdown: '' })
  const [busy, setBusy] = useState(false)

  const selected = useMemo(
    () => questions.data.find((q) => q.id === selectedId) ?? questions.data[0] ?? null,
    [questions.data, selectedId]
  )
  const threadAnswers = useMemo(
    () => (selected ? answers.data.filter((a) => a.question_id === selected.id) : []),
    [answers.data, selected]
  )

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to ask a question.')
    setBusy(true)
    const res = await api.create<QAQuestion>('qa_questions', {
      user_id: user.id,
      subject: form.subject.trim(),
      title: form.title.trim(),
      body_markdown: form.body_markdown.trim(),
      status: 'open',
    })
    setBusy(false)
    if (!res.ok || !res.data) return showError(res.error ?? 'Failed to post question.')
    success('Question posted!')
    setAskOpen(false)
    setForm({ subject: '', title: '', body_markdown: '' })
    questions.setData((prev) => [res.data!, ...prev])
    setSelectedId(res.data.id)
  }

  const handleAnswer = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user || !selected || !answerBody.trim()) return
    const res = await api.create<QAAnswer>('qa_answers', {
      question_id: selected.id,
      user_id: user.id,
      body_markdown: answerBody.trim(),
      upvotes: 0,
    })
    if (!res.ok || !res.data) return showError(res.error ?? 'Failed to post answer.')
    answers.setData((prev) => [...prev, res.data!])
    if (selected.status === 'open') {
      await api.update('qa_questions', selected.id, { status: 'answered' })
      questions.setData((prev) => prev.map((q) => (q.id === selected.id ? { ...q, status: 'answered' } : q)))
    }
    setAnswerBody('')
    success('Answer posted!')
  }

  const handleUpvote = async (ans: QAAnswer) => {
    const next = Number(ans.upvotes || 0) + 1
    const res = await api.update<QAAnswer>('qa_answers', ans.id, { upvotes: next })
    if (!res.ok) return showError(res.error ?? 'Could not upvote.')
    answers.setData((prev) => prev.map((a) => (a.id === ans.id ? { ...a, upvotes: next } : a)))
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Community"
        title="Q&A Forum"
        description="Ask academic questions and share worked answers across all subjects."
        actions={
          <Button onClick={() => setAskOpen(true)}>
            <Plus className="w-4 h-4" /> Ask question
          </Button>
        }
      />

      {questions.loading ? (
        <LoadingState label="Loading questions…" />
      ) : questions.error ? (
        <ErrorState message={questions.error} onRetry={questions.refresh} />
      ) : questions.data.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No questions yet"
          description="Stuck on a past question or concept? Ask the community."
          action={<Button onClick={() => setAskOpen(true)}>Ask first question</Button>}
        />
      ) : (
        <div className="grid lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-5 space-y-2.5">
            {questions.data.map((q) => (
              <Card
                key={q.id}
                hover
                onClick={() => setSelectedId(q.id)}
                className={selected?.id === q.id ? 'border-brand bg-brand-soft/40' : ''}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <Badge tone="brand">{q.subject}</Badge>
                  <Badge tone={q.status === 'resolved' ? 'green' : 'neutral'}>{q.status}</Badge>
                </div>
                <h3 className="text-sm font-bold text-ink">{q.title}</h3>
                <p className="text-[11px] text-muted mt-1">{formatRelativeTime(q.created_at)}</p>
              </Card>
            ))}
          </div>

          <div className="lg:col-span-7">
            {selected && (
              <Card className="p-6 space-y-5">
                <div className="space-y-2 border-b border-line pb-4">
                  <div className="flex items-center gap-2">
                    <Badge tone="brand">{selected.subject}</Badge>
                    <Badge>{selected.status}</Badge>
                  </div>
                  <h2 className="text-xl font-bold text-ink">{selected.title}</h2>
                  <MarkdownView text={selected.body_markdown} />
                </div>

                <div className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-muted">
                    Answers ({threadAnswers.length})
                  </h3>
                  {threadAnswers.length === 0 ? (
                    <p className="text-xs text-muted">No answers yet — be the first to help.</p>
                  ) : (
                    threadAnswers.map((a) => (
                      <div key={a.id} className="p-4 rounded-xl bg-surface2 space-y-2">
                        <MarkdownView text={a.body_markdown} />
                        <div className="flex items-center justify-between text-[11px] text-muted pt-1">
                          <span>{formatRelativeTime(a.created_at)}</span>
                          <button
                            onClick={() => handleUpvote(a)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-line hover:border-brand/40 text-ink font-semibold"
                          >
                            <ThumbsUp className="w-3 h-3" /> {a.upvotes}
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleAnswer} className="space-y-2.5 pt-2 border-t border-line">
                  <Label>Post an answer (markdown supported)</Label>
                  <Textarea
                    rows={3}
                    placeholder={user ? 'Write your explanation…' : 'Sign in to post an answer'}
                    value={answerBody}
                    onChange={(e) => setAnswerBody(e.target.value)}
                    disabled={!user}
                  />
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" disabled={!user || !answerBody.trim()}>
                      <Send className="w-4 h-4" /> Post answer
                    </Button>
                  </div>
                </form>
              </Card>
            )}
          </div>
        </div>
      )}

      <Modal open={askOpen} onClose={() => setAskOpen(false)} title="Ask a question">
        <form onSubmit={handleAsk} className="space-y-4">
          <div>
            <Label>Subject</Label>
            <Input value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} placeholder="e.g. Core Mathematics" required />
          </div>
          <div>
            <Label>Title</Label>
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <Label>Details (markdown)</Label>
            <Textarea rows={4} value={form.body_markdown} onChange={(e) => setForm({ ...form, body_markdown: e.target.value })} required />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAskOpen(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Post question</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
