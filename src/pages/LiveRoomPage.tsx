import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Camera, Eraser, Square, Users } from 'lucide-react'
import { api } from '../lib/api'
import type { LiveSession, Transcript, WhiteboardSnapshot } from '../lib/types'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { Badge, Button, Card, ErrorState, LoadingState } from '../components/ui'
import { formatRelativeTime, nowIso } from '../lib/utils'

const COLORS = ['#142030', '#1a4f8a', '#d48f2a', '#15803d', '#dc2626']

export function LiveRoomPage() {
  const { sessionId } = useParams<{ sessionId: string }>()
  const { user } = useAuth()
  const { success, error: showError } = useToast()

  const [session, setSession] = useState<LiveSession | null>(null)
  const [snapshots, setSnapshots] = useState<WhiteboardSnapshot[]>([])
  const [transcripts, setTranscripts] = useState<Transcript[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [penColor, setPenColor] = useState(COLORS[1])
  const [savingSnap, setSavingSnap] = useState(false)

  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const drawingRef = useRef(false)

  const load = async () => {
    if (!sessionId) return
    setLoading(true)
    setError(null)
    const [sRes, wRes, tRes] = await Promise.all([
      api.get<LiveSession>('live_sessions', sessionId),
      api.list<WhiteboardSnapshot>('whiteboard_snapshots', { limit: 100 }),
      api.list<Transcript>('transcripts', { limit: 50 }),
    ])
    setLoading(false)
    if (!sRes.ok || !sRes.data) {
      setError(sRes.error ?? 'Live session not found')
      return
    }
    setSession(sRes.data)
    setSnapshots((wRes.data ?? []).filter((w) => w.session_id === sessionId))
    setTranscripts((tRes.data ?? []).filter((t) => t.video_id === sessionId))
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }, [loading])

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: ((e.clientX - rect.left) / rect.width) * e.currentTarget.width,
      y: ((e.clientY - rect.top) / rect.height) * e.currentTarget.height,
    }
  }

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    drawingRef.current = true
    const { x, y } = getPos(e)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.strokeStyle = penColor
    ctx.lineWidth = 3
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
  }

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    const { x, y } = getPos(e)
    ctx.lineTo(x, y)
    ctx.stroke()
  }

  const stopDraw = () => {
    drawingRef.current = false
  }

  const clearBoard = () => {
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }

  const saveSnapshot = async () => {
    if (!canvasRef.current || !session) return
    setSavingSnap(true)
    const dataUrl = canvasRef.current.toDataURL('image/png', 0.8)
    const res = await api.create<WhiteboardSnapshot>('whiteboard_snapshots', {
      session_id: session.id,
      data_url: dataUrl,
    })
    setSavingSnap(false)
    if (!res.ok || !res.data) return showError(res.error ?? 'Could not save snapshot.')
    setSnapshots((prev) => [res.data!, ...prev])
    success('Whiteboard snapshot saved!')
  }

  const endSession = async () => {
    if (!session) return
    const res = await api.update<LiveSession>('live_sessions', session.id, {
      status: 'ended',
      ended_at: nowIso(),
    })
    if (!res.ok || !res.data) return showError(res.error ?? 'Could not end session.')
    setSession(res.data)
    success('Session ended.')
  }

  if (loading) return <LoadingState label="Connecting to live room…" />
  if (error || !session) return <ErrorState message={error ?? 'Session not found'} onRetry={load} />

  const isHost = user?.id === session.teacher_id

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/classrooms" className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink">
          <ArrowLeft className="w-4 h-4" /> Back to classrooms
        </Link>
        <div className="flex items-center gap-2">
          <Badge tone={session.status === 'live' ? 'red' : 'neutral'}>
            {session.status === 'live' && <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />}
            {session.status}
          </Badge>
          <Badge>
            <Users className="w-3.5 h-3.5" /> {session.viewer_count}
          </Badge>
          {isHost && session.status === 'live' && (
            <Button size="xs" variant="danger" onClick={endSession}>
              <Square className="w-3 h-3" /> End session
            </Button>
          )}
        </div>
      </div>

      <h1 className="text-2xl font-bold tracking-tight text-ink">{session.title}</h1>

      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 space-y-4">
          {session.video_url && (
            <div className="rounded-2xl overflow-hidden border border-line bg-[#0c1118]">
              <video src={session.video_url} controls className="w-full max-h-[340px]" />
            </div>
          )}

          <Card className="p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold text-ink">Interactive Whiteboard</p>
              <div className="flex items-center gap-2">
                {COLORS.map((c) => (
                  <button
                    key={c}
                    onClick={() => setPenColor(c)}
                    className={`w-6 h-6 rounded-full border-2 ${penColor === c ? 'border-brand scale-110' : 'border-transparent'}`}
                    style={{ backgroundColor: c }}
                    aria-label={`Select pen color ${c}`}
                  />
                ))}
                <Button size="xs" variant="outline" onClick={clearBoard}>
                  <Eraser className="w-3.5 h-3.5" /> Clear
                </Button>
                <Button size="xs" loading={savingSnap} onClick={saveSnapshot}>
                  <Camera className="w-3.5 h-3.5" /> Save snapshot
                </Button>
              </div>
            </div>
            <div className="rounded-xl border border-line overflow-hidden bg-white touch-none">
              <canvas
                ref={canvasRef}
                width={960}
                height={480}
                onPointerDown={startDraw}
                onPointerMove={draw}
                onPointerUp={stopDraw}
                onPointerLeave={stopDraw}
                className="w-full h-auto cursor-crosshair block"
              />
            </div>
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <Card className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-ink">Transcript</h2>
            {transcripts.length === 0 ? (
              <p className="text-xs text-muted">No transcript recorded for this session yet.</p>
            ) : (
              <div className="space-y-2 text-xs text-ink/90 max-h-60 overflow-y-auto">
                {transcripts.map((t) => (
                  <div key={t.id} className="p-2.5 rounded-lg bg-surface2">
                    <p className="text-[10px] text-muted uppercase font-bold mb-1">{t.language} · {t.status}</p>
                    <p>{t.transcript_text || 'Processing…'}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-3">
            <h2 className="text-sm font-bold text-ink">Saved Snapshots ({snapshots.length})</h2>
            {snapshots.length === 0 ? (
              <p className="text-xs text-muted">Draw on the whiteboard and click Save snapshot to persist it.</p>
            ) : (
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {snapshots.map((snap) => (
                  <div key={snap.id} className="border border-line rounded-xl overflow-hidden bg-white">
                    <img src={snap.data_url} alt="Whiteboard snapshot" className="w-full h-auto" />
                    <p className="text-[10px] text-muted px-2.5 py-1 bg-surface border-t border-line">
                      {formatRelativeTime(snap.created_at)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  )
}
