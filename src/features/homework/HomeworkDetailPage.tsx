import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Input, Select, Textarea, toast, Avatar, Spinner, Icon, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'
import { Markdown } from '../../lib/markdown'
import { SUBJECTS } from '../../lib/ghana'
import type { EducationLevel } from '../../lib/types'

export function HomeworkDetailPage({ create = false }: { create?: boolean }) {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const user = useAppStore((s) => s.user)
  const isTeacher = (user?.teacherVerificationTier ?? 'none') !== 'none'

  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [subject, setSubject] = useState('')
  const [level, setLevel] = useState<EducationLevel>(user?.educationLevel ?? 'SHS')
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)

  const { data: q, loading } = useApiData(() => (id ? api.getQuestion(id) : Promise.resolve({ ok: true, data: undefined })), [id])
  const { data: answers, refresh } = useApiData(() => (id ? api.listAnswers(id) : Promise.resolve({ ok: true, data: [] })), [id])

  if (create) {
    const subjects = SUBJECTS[level] ?? []
    async function submit(e: React.FormEvent) {
      e.preventDefault()
      if (!user) return
      setBusy(true)
      const res = await api.askQuestion(user.id, { title, bodyMarkdown: body, subject, educationLevel: level })
      setBusy(false)
      if (!res.ok || !res.data) return toast(res.error ?? 'Failed', 'error')
      toast('Question posted', 'success')
      navigate(`/homework/${res.data.id}`)
    }
    return (
      <div className="page">
        <div className="row" style={{ marginBottom: 12 }}>
          <button className="icon-btn" onClick={() => navigate(-1)}><Icon name="back" size={20} /></button>
          <h2 className="page-title" style={{ fontSize: 18 }}>{t('homework.ask')}</h2>
        </div>
        <form onSubmit={submit} className="stack">
          <Card>
            <Input label={t('homework.title')} value={title} onChange={(e) => setTitle(e.target.value)} required />
            <Textarea label={t('homework.question')} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Use $...$ for maths, e.g. Solve $x^2 - 5x + 6 = 0$" rows={6} required />
            <Select label={t('homework.subject')} value={subject} onChange={(e) => setSubject(e.target.value)} required>
              <option value="">{t('common.select')}…</option>
              {subjects.map((s) => <option key={s}>{s}</option>)}
            </Select>
            <Select label={t('onboarding.level')} value={level} onChange={(e) => setLevel(e.target.value as EducationLevel)}>
              {(['JHS', 'SHS', 'UNIVERSITY', 'OTHER'] as EducationLevel[]).map((l) => <option key={l}>{l}</option>)}
            </Select>
          </Card>
          <Card className="small muted">
            <p>Preview:</p>
            <Markdown source={body || '_Your question will render here with maths._'} />
          </Card>
          <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('homework.ask')}</Button>
        </form>
      </div>
    )
  }

  if (loading) return <Spinner />
  if (!q) return <div className="page"><EmptyState icon="homework" title="Not found" /></div>

  async function submitAnswer(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !q) return
    setBusy(true)
    const res = await api.answerQuestion(user.id, q.id, answer)
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? 'Failed', 'error')
    setAnswer('')
    toast('Answer posted', 'success')
    refresh()
  }

  async function upvote(aid: string) {
    if (!user) return
    await api.upvoteAnswer(user.id, aid)
    refresh()
  }

  return (
    <div className="page">
      <div className="row" style={{ marginBottom: 12 }}>
        <Link to="/homework" className="icon-btn"><Icon name="back" /></Link>
        <span className={`badge ${q.status === 'open' ? 'badge-warn' : 'badge-success'}`}>{q.status}</span>
      </div>

      <Card style={{ marginBottom: 12 }}>
        <h2 style={{ fontSize: 18, margin: 0 }}>{q.title}</h2>
        <div className="meta" style={{ margin: '8px 0' }}>
          <strong>{q.subject}</strong> · {q.educationLevel} · {new Date(q.createdAt).toLocaleDateString()}
        </div>
        <Markdown source={q.bodyMarkdown} />
      </Card>

      <div className="section-title">{t('homework.answers')} ({answers?.length ?? 0})</div>
      {answers?.map((a) => (
        <Card key={a.id} className="card-row" style={{ marginBottom: 10, alignItems: 'flex-start' }}>
          <Avatar name={a.userId} size={36} />
          <div className="card-body">
            <div className="row between" style={{ marginBottom: 4 }}>
              <div className="row" style={{ gap: 6 }}>
                <span className="small">{a.userId}</span>
                {a.isTeacherAnswer && <span className="badge badge-gold">Teacher</span>}
                {a.verified && <span className="badge badge-success">{t('common.verified')}</span>}
              </div>
              <button className="badge badge-neutral" style={{ border: 'none' }} onClick={() => upvote(a.id)}>
                ▲ {a.upvotes?.length ?? 0}
              </button>
            </div>
            <Markdown source={a.bodyMarkdown} />
          </div>
        </Card>
      ))}

      <form onSubmit={submitAnswer} className="stack" style={{ marginTop: 14 }}>
        <Card>
          <Textarea label={isTeacher ? 'Your answer (as teacher)' : t('homework.answer')} value={answer} onChange={(e) => setAnswer(e.target.value)} rows={4} placeholder="Type your answer — maths in $...$" required />
        </Card>
        <Button type="submit" full size="md" disabled={busy}>{busy ? t('common.loading') : t('homework.answer')}</Button>
      </form>
    </div>
  )
}
