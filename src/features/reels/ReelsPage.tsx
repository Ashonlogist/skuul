import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData, useUserMap } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Card, Icon, toast, Sheet, Textarea, Button } from '../../components/ui'
import { api } from '../../lib/useData'
import { rankFeed } from '../../lib/ranking/recommender'
import type { Reel } from '../../lib/types'

export function ReelsPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const navigate = useNavigate()

  const { data: reels, refresh } = useApiData(() => api.getFeed(user?.id ?? '', {}), [user?.id])
  const userMap = useUserMap()

  const ranked = rankReels(reels, userMap, user)

  const [idx, setIdx] = useState(0)
  const [paused, setPaused] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [comments, setComments] = useState<Record<string, string>>({})
  const [sheetReel, setSheetReel] = useState<string | null>(null)

  const reel = ranked[idx]

  useEffect(() => {
    const v = videoRef.current
    if (!v || !reel) return
    paused ? v.pause() : v.play().catch(() => {})
  }, [reel, idx, paused])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') setIdx((i) => Math.min(i + 1, ranked.length - 1))
      if (e.key === 'ArrowUp') setIdx((i) => Math.max(i - 1, 0))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ranked.length])

  useEffect(() => {
    if (reel && user) api.logEngagement({ userId: user.id, targetType: 'reel', targetId: reel.id, eventType: 'watch', weight: 1 })
  }, [reel?.id])

  if (!reel) {
    return (
      <div className="page" style={{ paddingTop: 40 }}>
        <div className="row between">
          <h2 className="page-title" style={{ fontSize: 18 }}>{t('nav.reels')}</h2>
          <Link to="/reels/upload" className="btn btn-primary btn-sm"><Icon name="plus" size={16} /> {t('reels.upload')}</Link>
        </div>
        <Card style={{ marginTop: 20, textAlign: 'center' }}>
          <Icon name="reels" size={36} className="faint" />
          <p>No reels yet. Be the first skuuldent to teach something in 60 seconds!</p>
          <Link to="/reels/upload" className="btn btn-primary btn-md">{t('reels.upload')}</Link>
        </Card>
      </div>
    )
  }

  const creator = reel.userId ? userMap.get(reel.userId) : undefined

  async function like(r: typeof reel) {
    if (!user) return
    const res = await api.likeReel(user.id, r.id)
    if (res.ok) { toast('Liked', 'success'); refresh() }
  }
  async function toggleFollow(cid: string) {
    if (!user) return
    const res = await api.follow(user.id, cid, 'creator')
    if (res.ok) { toast('Followed', 'success'); refresh() }
  }
  async function sendComment(reelId: string) {
    const body = comments[reelId] ?? ''
    if (!body.trim()) return
    const res = await api.commentOnReel(user?.id ?? '', reelId, body)
    if (res.ok) { toast('Commented', 'success'); setComments((c) => ({ ...c, [reelId]: '' })); refresh() }
  }

  return (
    <div className="reels-root">
      <div className="reels-topbar">
        <h2 className="page-title" style={{ fontSize: 18, color: '#fff', margin: 0 }}>{t('nav.reels')}</h2>
        <div className="row" style={{ gap: 10 }}>
          <button className="icon-btn light" onClick={() => setPaused((p) => !p)}><Icon name={paused ? 'play' : 'pause'} size={20} /></button>
          <Link to="/reels/upload" className="icon-btn light"><Icon name="plus" size={20} /></Link>
        </div>
      </div>

      {ranked.length > 1 && (
        <div style={{ position: 'absolute', top: 58, right: 12, zIndex: 3 }}>
          <span className="badge badge-gold">{idx + 1}/{ranked.length}</span>
        </div>
      )}

      <div className="reels-stage" onClick={() => setPaused((p) => !p)}>
        <video key={reel.id} ref={videoRef} src={reel.videoUrl} loop muted={false} playsInline className="reels-video" preload="metadata" />
        {paused && <div className="reels-paused"><Icon name="play" size={44} /></div>}
        <div className="reels-overlay" />
        <div className="reels-info">
          <div className="reels-title">{reel.title}</div>
          <div className="reels-subject">{reel.subject} · {reel.educationLevel}</div>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <Avatar name={creator?.displayName ?? reel.userId} size={34} />
            <strong>{creator?.displayName ?? 'Skuuldent'}</strong>
            <span className={`badge ${(creator?.teacherVerificationTier ?? 'none') !== 'none' ? 'badge-gold' : 'badge-neutral'}`}>
              {(creator?.teacherVerificationTier ?? 'none') !== 'none' ? 'Teacher' : 'Creator'}
            </span>
            {creator && creator.id !== user?.id && (
              <button className="badge badge-danger" style={{ border: 'none' }} onClick={() => toggleFollow(creator.id)}>+ Follow</button>
            )}
          </div>
          {reel.description && <p className="reels-desc">{reel.description}</p>}
        </div>
        <div className="reels-actions">
          <button className="reels-action" onClick={() => like(reel)}><Icon name="like" size={26} /></button>
          <button className="reels-action" onClick={() => setSheetReel(reel.id)}><Icon name="comment" size={26} /></button>
          <button className="reels-action" onClick={() => setPaused((p) => !p)}><Icon name="pause" size={26} /></button>
        </div>
      </div>

      <Sheet open={!!sheetReel} onClose={() => setSheetReel(null)} title="Comments">
        <div className="stack">
          <Textarea placeholder={t('reels.commentPlaceholder')} value={comments[sheetReel ?? ''] ?? ''} onChange={(e) => setComments((c) => ({ ...c, [sheetReel ?? '']: e.target.value }))} rows={3} />
          <Button full onClick={() => sheetReel && sendComment(sheetReel)}>Post comment</Button>
        </div>
      </Sheet>
    </div>
  )
}

function rankReels(reels: Reel[] | undefined, creators: Map<string, any>, user: any) {
  if (!reels || !user) return []
  return rankFeed(
    {
      viewer: { id: user.id, educationLevel: user.educationLevel, program: user.program, schoolId: user.schoolId },
      reels,
      creators,
      engagementEvents: [],
      follows: [],
    },
    undefined,
    30,
  )
}
