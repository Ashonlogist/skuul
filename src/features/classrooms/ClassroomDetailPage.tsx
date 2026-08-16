import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Icon, Spinner, toast, Input } from '../../components/ui'
import { api } from '../../lib/useData'
import { useState } from 'react'

export function ClassroomDetailPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const user = useAppStore((s) => s.user)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)

  const { data: c, loading } = useApiData(() => api.getClassroom(id), [id])
  const { data: lessons, refresh } = useApiData(() => api.listClassroomLessons(id), [id])
  const { data: sessions } = useApiData(() => api.listLiveSessions(id), [id])
  const { data: myEnrollments, refresh: refEnroll } = useApiData(() => api.listMyEnrollments(user?.id ?? ''), [user?.id, id])

  if (loading) return <Spinner />
  if (!c) return <div className="page"><Button onClick={() => navigate(-1)}>Back</Button><p>Not found</p></div>

  const joined = (myEnrollments ?? []).some((e) => e.classroomId === id)

  async function join() {
    if (!user || !c) return
    setBusy(true)
    const res = await api.enroll(user.id, id, c.isPaid ? 'mtn_momo' : undefined)
    setBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast('Joined', 'success')
    refEnroll(); refresh()
  }

  const isOwner = user?.id === c.teacherId

  return (
    <div className="page">
      <Card style={{ background: 'linear-gradient(150deg, var(--blue-900), var(--blue-600))', color: '#fff', border: 'none', marginBottom: 14 }}>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: 19 }}>{c.title}</h2>
            <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, margin: '6px 0 0' }}>{c.subject} · {c.educationLevel}</p>
          </div>
          <span className={`badge ${c.isPaid ? 'badge-gold' : 'badge-success'}`}>{c.isPaid ? `GH₵${c.priceCedis}` : t('common.free')}</span>
        </div>
        {c.description && <p style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14, marginTop: 10 }}>{c.description}</p>}

        {!joined && !isOwner && (
          <div className="stack" style={{ marginTop: 12 }}>
            <Input placeholder="Invite code (optional)" value={code} onChange={(e) => setCode(e.target.value)} />
            <Button variant="success" full size="md" onClick={join} disabled={busy}>{busy ? '…' : t('classrooms.join')}</Button>
          </div>
        )}
        {joined && <div className="badge badge-gold" style={{ marginTop: 10 }}>✓ {t('classrooms.joined')}</div>}
      </Card>

      {isOwner && (
        <div className="row" style={{ gap: 8, marginBottom: 14 }}>
          <Button variant="secondary" size="sm" onClick={() => navigate(`/live/${c.id}`)}><Icon name="live" size={16} /> Start live</Button>
          <Button variant="secondary" size="sm" onClick={() => toast('Lesson editor coming with Nhost file upload', 'info')}><Icon name="plus" size={16} /> Add lesson</Button>
        </div>
      )}

      <div className="section-title">{t('nav.live')}</div>
      {sessions?.map((s) => (
        <Link key={s.id} to={`/live/${s.classroomId}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: 'var(--red-soft)', color: 'var(--danger)' }}><Icon name="live" size={18} /></span>
            <div className="card-body">
              <div className="card-title">{s.title}</div>
              <div className="meta"><span className={`badge ${s.status === 'live' ? 'badge-danger' : s.status === 'scheduled' ? 'badge-warn' : 'badge-success'}`}>{s.status}</span></div>
            </div>
          </Card>
        </Link>
      ))}

      <div className="section-title">{t('nav.courses')} · {t('common.lessons')}</div>
      {lessons?.map((l) => (
        <Card key={l.id} className="card-row" style={{ marginBottom: 10 }}>
          <span className="module-icon" style={{ background: 'var(--blue-100)', color: 'var(--blue-800)' }}><Icon name={l.contentType === 'video' ? 'video' : 'text'} size={18} /></span>
          <div className="card-body">
            <div className="card-title">{l.title}</div>
            <div className="card-sub">{l.contentType}</div>
          </div>
        </Card>
      ))}
    </div>
  )
}
