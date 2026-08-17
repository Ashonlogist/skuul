import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Icon, Spinner } from '../../components/ui'
import { api } from '../../lib/useData'

export function TestDetailPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const user = useAppStore((s) => s.user)

  const { data: test, loading } = useApiData(() => api.getTest(id), [id])
  const { data: attempts } = useApiData(() => (user ? api.listAttempts(user.id, id) : Promise.resolve({ ok: true, data: [] })), [user?.id, id])

  if (loading) return <Spinner />
  if (!test) return <div className="page">{t('tests.notFound')}</div>

  const last = (attempts ?? []).filter((a) => a.submittedAt)[0]

  async function start() {
    if (!user) return
    const res = await api.startAttempt(user.id, id)
    if (!res.ok || !res.data) return
    navigate(`/tests/${id}/take/${res.data.id}`)
  }

  return (
    <div className="page animate-fade-in">
      <Card style={{ background: 'linear-gradient(150deg, var(--orange-600), var(--orange))', color: '#fff', border: 'none', marginBottom: 14 }}>
        <div className="row" style={{ alignItems: 'center', marginBottom: 10 }}>
          <Link to="/tests" className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700, marginLeft: 8 }}>{test.title}</div>
        </div>
        <span className="badge badge-gold">{test.examType}</span>
        <p style={{ margin: '8px 0 0', color: 'rgba(255,255,255,0.9)', fontSize: 14 }}>
          {test.subject} · {test.educationLevel} · {test.questionCount} questions · {test.durationMinutes} min
        </p>
      </Card>

      <Card style={{ marginBottom: 12 }}>
        <div className="row between">
          <div className="small">{t('tests.kind')}</div><strong>{test.kind}</strong>
        </div>
        <div className="row between" style={{ marginTop: 8 }}>
          <div className="small">{t('tests.review')}</div><span className={`badge ${test.reviewStatus === 'approved' ? 'badge-success' : test.reviewStatus === 'pending_review' ? 'badge-warn' : 'badge-neutral'}`}>{test.reviewStatus}</span>
        </div>
        <div className="row between" style={{ marginTop: 8 }}>
          <div className="small">{t('tests.visibility')}</div><strong>{test.isPublic ? t('tests.public') : t('tests.classroomOnly')}</strong>
        </div>
      </Card>

      {last && (
        <Card style={{ marginBottom: 12 }}>
          <div className="row between">
            <div>
              <div className="small faint">{t('tests.lastAttempt')}</div>
              <div style={{ fontSize: 24, fontWeight: 800 }}>{last.score} / {last.maxScore}</div>
              {!last.autoGraded && <span className="badge badge-warn">{t('tests.theoryPending')}</span>}
            </div>
            <Link to={`/tests/${id}/take/${last.id}`} className="btn btn-secondary btn-md">{t('tests.review')}</Link>
          </div>
        </Card>
      )}

      <Button variant="primary" full size="lg" onClick={start}>{t('tests.start')}</Button>
    </div>
  )
}
