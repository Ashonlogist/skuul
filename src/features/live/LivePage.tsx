import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Button, Card, Icon, Spinner, toast } from '../../components/ui'
import { api } from '../../lib/useData'

export function LivePage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const user = useAppStore((s) => s.user)
  const [lowData, setLowData] = useState(false)

  const { data: session, loading } = useApiData(() => api.getLiveSession(id), [id])
  const { data: classroom } = useApiData(() => api.getClassroom(session?.classroomId ?? ''), [session?.classroomId])

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)
  const [hasInk, setHasInk] = useState(false)

  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const dpr = window.devicePixelRatio || 1
    const rect = c.getBoundingClientRect()
    c.width = rect.width * dpr
    c.height = rect.height * dpr
    const ctx = c.getContext('2d')
    if (ctx) {
      ctx.scale(dpr, dpr)
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.strokeStyle = '#1d4ed8'
    }
  }, [])

  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    drawing.current = true
    const c = canvasRef.current!
    const r = c.getBoundingClientRect()
    const ctx = c.getContext('2d')!
    ctx.beginPath()
    ctx.moveTo(e.clientX - r.left, e.clientY - r.top)
    setHasInk(true)
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return
    const c = canvasRef.current!
    const r = c.getBoundingClientRect()
    const ctx = c.getContext('2d')!
    ctx.lineTo(e.clientX - r.left, e.clientY - r.top)
    ctx.stroke()
  }
  function stop() {
    drawing.current = false
  }
  function clear() {
    const c = canvasRef.current
    if (!c) return
    c.getContext('2d')!.clearRect(0, 0, c.width, c.height)
    setHasInk(false)
  }
  async function saveSnapshot() {
    const c = canvasRef.current
    if (!c) return
    const dataUrl = c.toDataURL('image/png')
    const res = await api.saveWhiteboardSnapshot(id, dataUrl, user?.id ?? '')
    if (res.ok) toast(t('live.whiteboardSaved'), 'success')
    else toast(res.error ?? 'Failed', 'error')
  }

  if (loading) return <Spinner />
  if (!session) return <div className="page animate-fade-in">{t('live.notFound')}</div>

  const isTeacher = user?.id === session.teacherId
  const isLive = session.status === 'live'

  async function end(record: boolean) {
    const res = await api.endLiveSession(id, { recordAsLesson: record, clipToReel: false })
    if (res.ok) toast(t('live.sessionEnded'), 'success')
    else toast(res.error ?? 'Failed', 'error')
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))', color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14 }}>
        <div className="row between" style={{ alignItems: 'center' }}>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <Link to={`/classrooms/${session.classroomId}`} className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
            <span className="module-icon" style={{ background: 'var(--red-soft)', color: 'var(--danger)' }}><Icon name="live" size={20} /></span>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700 }}>{session.title}</div>
              <div style={{ opacity: 0.8, fontSize: '0.85rem' }}>{classroom?.title}</div>
            </div>
          </div>
          <div className="row" style={{ gap: 6 }}>
            {isLive && <span className="badge badge-danger"><span className="live-dot" /> {t('live.badgeLive')}</span>}
            <span className="badge badge-neutral">👁 {session.viewerCount}</span>
          </div>
        </div>
      </div>

      <button className={`badge ${lowData ? 'badge-info' : 'badge-neutral'}`} onClick={() => setLowData(!lowData)} style={{ border: 'none', marginBottom: 10 }}>
        {lowData ? `📶 ${t('live.audioOnly')}` : t('live.videoOn')}
      </button>

      {session.videoUrl && !lowData ? (
        <Card style={{ padding: 0, overflow: 'hidden', marginBottom: 12 }}>
          <video src={session.videoUrl} controls style={{ width: '100%', maxHeight: 220, display: 'block', background: '#000' }} autoPlay muted playsInline />
        </Card>
      ) : (
        <Card style={{ marginBottom: 12, display: 'grid', placeItems: 'center', height: 130, background: 'var(--blue-900)', color: '#fff' }}>
          <div className="row" style={{ gap: 10, alignItems: 'center' }}>
            <span className="live-dot" />
            <strong>{lowData ? t('live.audioStreamActive') : isLive ? t('live.streamStarting') : t('live.sessionEnded')}</strong>
          </div>
        </Card>
      )}

      <div className="section-title">{t('live.whiteboard')} {isTeacher && hasInk && <span className="small faint">· {t('live.drawHint')}</span>}</div>
      <Card style={{ padding: 0, overflow: 'hidden', marginBottom: 8 }}>
        <canvas
          ref={canvasRef}
          style={{ width: '100%', height: 280, touchAction: 'none', background: '#fff', display: 'block' }}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={stop}
          onPointerLeave={stop}
        />
      </Card>
      <div className="row" style={{ gap: 8, marginBottom: 14 }}>
        <Button variant="secondary" size="sm" onClick={clear} disabled={!hasInk}>{t('common.clear')}</Button>
        <Button variant="primary" size="sm" onClick={saveSnapshot}>{t('live.saveSnapshot')}</Button>
        {isTeacher && isLive && (
          <>
            <Button variant="success" size="sm" onClick={() => end(true)}>{t('live.endSaveLesson')}</Button>
            <Button variant="danger" size="sm" onClick={() => end(false)}>{t('common.end')}</Button>
          </>
        )}
      </div>

      {session.whiteboardSnapshots.length > 0 && (
        <>
          <div className="section-title">{t('live.savedWhiteboards')}</div>
          <div className="wrap row" style={{ gap: 8 }}>
            {session.whiteboardSnapshots.map((s, i) => <img key={i} src={s} alt="whiteboard" style={{ width: 96, height: 64, objectFit: 'cover', borderRadius: 10, border: '1px solid var(--line)' }} />)}
          </div>
        </>
      )}
    </div>
  )
}
