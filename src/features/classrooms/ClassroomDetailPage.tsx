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
  if (!c) return <div className="page animate-fade-in"><button className="icon-btn" onClick={() => navigate(-1)}><Icon name="back" size={20} /></button><p>{t('common.notFound')}</p></div>

  const joined = (myEnrollments ?? []).some((e) => e.classroomId === id)

  async function join() {
    if (!user || !c) return
    setBusy(true)
    const res = await api.enroll(user.id, id, c.isPaid ? 'mtn_momo' : undefined)
    setBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast(t('classrooms.joined'), 'success')
    refEnroll(); refresh()
  }

  const isOwner = user?.id === c.teacherId

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(135deg, var(--gold-soft), var(--warn))', color: '#fff', borderRadius: 14, padding: '20px 16px', marginBottom: 16 }}>
        <div className="row" style={{ gap: 8, marginBottom: 10 }}>
          <button className="icon-btn" style={{ color: '#fff', background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 'var(--r-sm)' }} onClick={() => navigate(-1)}><Icon name="back" size={20} /></button>
        </div>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)' }}>{c.title}</h2>
            <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, margin: '6px 0 0' }}>{c.subject} · {c.educationLevel}</p>
          </div>
          <span className={`badge ${c.isPaid ? 'badge-gold' : 'badge-success'}`}>{c.isPaid ? `GH₵${c.priceCedis}` : t('common.free')}</span>
        </div>
        {c.description && <p style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14, marginTop: 10 }}>{c.description}</p>}
      </div>

      {!joined && !isOwner && (
        <Card style={{ marginBottom: 14 }}>
          <Input placeholder={t('classrooms.inviteCodePlaceholder')} value={code} onChange={(e) => setCode(e.target.value)} />
          <Button variant="success" full size="md" onClick={join} disabled={busy} style={{ marginTop: 8 }}>{busy ? '…' : t('classrooms.join')}</Button>
        </Card>
      )}
      {joined && <div className="badge badge-gold" style={{ marginBottom: 14 }}>✓ {t('classrooms.joined')}</div>}

      {isOwner && (
        <div className="row" style={{ gap: 8, marginBottom: 14 }}>
          <Button variant="secondary" size="sm" onClick={() => navigate(`/live/${c.id}`)}><Icon name="live" size={16} /> {t('classrooms.startLive')}</Button>
          <Button variant="secondary" size="sm" onClick={() => toast(t('classrooms.lessonEditorSoon'), 'info')}><Icon name="plus" size={16} /> {t('classrooms.addLesson')}</Button>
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
