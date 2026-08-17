import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { Button, Card, Icon, Spinner, toast } from '../../components/ui'
import { api } from '../../lib/useData'
import { Markdown } from '../../lib/markdown'

export function TakeTestPage() {
  const { t } = useTranslation()
  const { id = '', attemptId = '' } = useParams()
  const navigate = useNavigate()

  const { data: attempt, loading } = useApiData(() => api.getAttempt(attemptId), [attemptId])
  const { data: questions } = useApiData(() => api.listTestQuestions(id), [id])
  const { data: test } = useApiData(() => api.getTest(id), [id])

  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null)
  const submittingRef = useRef(false)
  const answersRef = useRef<Record<string, string>>({})
  answersRef.current = answers

  const submitted = !!attempt?.submittedAt

  useEffect(() => {
    if (!attempt || submitted || !test) return
    const deadline = new Date(attempt.startedAt).getTime() + (test.durationMinutes ?? 60) * 60_000
    const tick = () => {
      const left = Math.max(0, Math.round((deadline - Date.now()) / 1000))
      setSecondsLeft(left)
      if (left <= 0 && !submittingRef.current) submitNow()
    }
    tick()
    const iv = setInterval(tick, 1000)
    return () => clearInterval(iv)
  }, [attempt, submitted, test])

  async function submitNow() {
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    const res = await api.submitAttempt(attemptId, answersRef.current)
    setSubmitting(false)
    if (res.ok) toast(submitted ? t('tests.updated') : t('tests.submitted'), 'success')
    else toast(res.error ?? 'Failed', 'error')
    navigate(`/tests/${id}`, { replace: true })
  }

  const qs = useMemo(() => [...(questions ?? [])].sort((a, b) => a.order - b.order), [questions])

  if (loading) return <Spinner />
  if (!attempt) return <div className="page">{t('tests.attemptNotFound')}</div>
  if (submitted) {
    const correct = qs.filter((q) => q.kind === 'objective' && answers[q.id]?.trim() === (q.correctAnswer ?? '').trim()).length
    return (
      <div className="page animate-fade-in">
        <Card style={{ background: 'linear-gradient(150deg, var(--orange-600), var(--orange))', color: '#fff', border: 'none', marginBottom: 14 }}>
          <div className="row" style={{ alignItems: 'center' }}>
            <Link to={`/tests/${id}`} className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700, marginLeft: 8 }}>{test?.title}</div>
          </div>
        </Card>
        <Card style={{ background: 'linear-gradient(150deg, var(--green-700), var(--green))', color: '#fff', border: 'none', textAlign: 'center', padding: 24 }}>
          <div className="small" style={{ opacity: 0.85 }}>{t('tests.yourScore')}</div>
          <div style={{ fontSize: 34, fontWeight: 800 }}>{attempt.score} / {attempt.maxScore}</div>
          {qs.length > 0 && <div className="small" style={{ marginTop: 6, opacity: 0.9 }}>{Math.round((attempt.score! / attempt.maxScore!) * 100)}% · {correct} {t('tests.objectiveCorrect')}</div>}
          {attempt.autoGraded ? <span className="badge badge-gold" style={{ marginTop: 8 }}>{t('tests.autoGraded')}</span> : <span className="badge badge-warn" style={{ marginTop: 8 }}>{t('tests.theoryPendingGrading')}</span>}
        </Card>
        {qs.map((q) => (
          <Card key={q.id} style={{ marginBottom: 10 }}>
            <div className="small muted">Q{q.order} · {q.marks} {t('tests.marks')} · {q.kind}</div>
            <Markdown source={q.questionMarkdown} />
            {q.options?.map((opt) => (
              <div key={opt} className={`badge ${opt === q.correctAnswer ? 'badge-success' : answers[q.id] === opt ? 'badge-warn' : 'badge-neutral'}`} style={{ marginTop: 6, display: 'block' }}>
                {opt === q.correctAnswer ? '✓ ' : answers[q.id] === opt ? '✗ ' : ''}{opt}
              </div>
            ))}
            {q.solutionMarkdown && (
              <div style={{ marginTop: 10, padding: 10, background: 'var(--blue-100)', borderRadius: 10 }}>
                <strong className="small">{t('tests.solution')}</strong>
                <Markdown source={q.solutionMarkdown} />
              </div>
            )}
          </Card>
        ))}
      </div>
    )
  }

  return (
    <div className="page animate-fade-in">
      <Card style={{ background: 'linear-gradient(150deg, var(--orange-600), var(--orange))', color: '#fff', border: 'none', marginBottom: 14 }}>
        <div className="row" style={{ alignItems: 'center' }}>
          <Link to={`/tests/${id}`} className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
          <div style={{ marginLeft: 8, flex: 1 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700 }}>{test?.title}</div>
            <div className="small" style={{ opacity: 0.85 }}>{qs.length} {t('tests.questions')}</div>
          </div>
          {secondsLeft !== null && (
            <span className={`badge ${secondsLeft < 60 ? 'badge-danger' : 'badge-info'}`}>
              ⏱ {Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')}
            </span>
          )}
        </div>
      </Card>

      {qs.map((q) => (
        <Card key={q.id} style={{ marginBottom: 10 }}>
          <div className="small muted">Q{q.order} · {q.marks} {t('tests.marks')} · {q.kind}</div>
          <Markdown source={q.questionMarkdown} />
          {q.kind === 'objective' && q.options ? (
            <div className="stack" style={{ marginTop: 8 }}>
              {q.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`badge ${answers[q.id] === opt ? 'badge-info' : 'badge-neutral'}`}
                  style={{ border: 'none', textAlign: 'left', padding: '10px 12px' }}
                  onClick={() => setAnswers((a) => ({ ...a, [q.id]: opt }))}
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <textarea
              className="field-input"
              rows={4}
              placeholder={t('tests.theoryPlaceholder')}
              value={answers[q.id] ?? ''}
              onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
            />
          )}
        </Card>
      ))}

      <div className="row" style={{ gap: 10, paddingBottom: 20 }}>
        <Button variant="primary" full size="lg" onClick={submitNow} disabled={submitting}>
          {submitting ? t('common.loading') : t('tests.submit')}
        </Button>
      </div>
    </div>
  )
}
