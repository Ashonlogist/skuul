import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData, useUserMap } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Icon, toast, Sheet, Textarea, Button } from '../../components/ui'
import { api } from '../../lib/useData'
import { rankFeed } from '../../lib/ranking/recommender'
import type { Reel } from '../../lib/types'

export function ReelsPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)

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
    v.muted = false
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
      <div className="page animate-fade-in" style={{ paddingTop: 40 }}>
        <div style={{
          background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))',
          color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14,
        }}>
          <div className="row between" style={{ alignItems: 'center' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>{t('nav.reels')}</h1>
              <p style={{ margin: '4px 0 0', fontSize: '0.8125rem', color: 'rgba(255,255,255,0.8)' }}>{t('reels.forYou')}</p>
            </div>
            <Link to="/reels/upload" className="btn btn-secondary btn-sm" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none' }}>
              <Icon name="plus" size={16} /> {t('reels.upload')}
            </Link>
          </div>
        </div>
        <div className="empty-state" style={{ marginTop: 40 }}>
          <span className="empty-icon"><Icon name="reels" size={34} /></span>
          <h3>{t('reels.emptyTitle')}</h3>
          <p>{t('reels.emptyBody')}</p>
          <Link to="/reels/upload" className="btn btn-primary btn-md">{t('reels.upload')}</Link>
        </div>
      </div>
    )
  }

  const creator = reel.userId ? userMap.get(reel.userId) : undefined

  const handleLike = useCallback(async (r: typeof reel) => {
    if (!user) return
    const res = await api.likeReel(user.id, r.id)
    if (res.ok) { toast(t('reels.liked'), 'success'); refresh() }
  }, [user?.id, reel?.id])

  const handleFollow = useCallback(async (cid: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!user) return
    const res = await api.follow(user.id, cid, 'creator')
    if (res.ok) { toast(t('reels.followed'), 'success'); refresh() }
  }, [user?.id])

  const handleComment = useCallback(async (reelId: string) => {
    const body = comments[reelId] ?? ''
    if (!body.trim()) return
    const res = await api.commentOnReel(user?.id ?? '', reelId, body)
    if (res.ok) { toast(t('reels.commented'), 'success'); setComments((c) => ({ ...c, [reelId]: '' })); refresh() }
  }, [user?.id, comments])

  return (
    <div style={{ position: 'relative', height: 'calc(100dvh - var(--nav-h) - var(--safe-bottom) - 60px)', overflow: 'hidden', borderRadius: 'var(--r-md)', margin: '0 14px' }}>
      {/* Top bar overlay */}
      <div style={{
        position: 'absolute', top: 0, left: 0, right: 0, zIndex: 4,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '12px 16px', background: 'linear-gradient(to bottom, rgba(0,0,0,0.6), transparent)',
      }}>
        <h2 style={{ fontSize: 18, color: '#fff', margin: 0, fontWeight: 700, fontFamily: 'var(--font-display)' }}>{t('nav.reels')}</h2>
        <div className="row" style={{ gap: 8 }}>
          <button className="icon-btn" style={{ color: '#fff', background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)' }} onClick={() => setPaused((p) => !p)}>
            <Icon name={paused ? 'play' : 'pause'} size={18} />
          </button>
          <Link to="/reels/upload" className="icon-btn" style={{ color: '#fff', background: 'rgba(255,255,255,0.15)', backdropFilter: 'blur(8px)' }}>
            <Icon name="plus" size={18} />
          </Link>
        </div>
      </div>

      {/* Counter badge */}
      {ranked.length > 1 && (
        <div style={{ position: 'absolute', top: 56, right: 12, zIndex: 4 }}>
          <span className="badge badge-gold">{idx + 1}/{ranked.length}</span>
        </div>
      )}

      {/* Video stage */}
      <div style={{ position: 'relative', height: '100%' }} onClick={() => setPaused((p) => !p)}>
        <video
          key={reel.id}
          ref={videoRef}
          src={reel.videoUrl}
          loop
          playsInline
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', background: '#000' }}
          preload="metadata"
        />

        {/* Pause overlay */}
        {paused && (
          <div style={{
            position: 'absolute', inset: 0, display: 'grid', placeItems: 'center',
            background: 'rgba(0,0,0,0.3)', zIndex: 2,
          }}>
            <span style={{
              width: 64, height: 64, borderRadius: '50%', background: 'rgba(255,255,255,0.2)',
              backdropFilter: 'blur(8px)', display: 'grid', placeItems: 'center',
            }}>
              <Icon name="play" size={32} />
            </span>
          </div>
        )}

        {/* Gradient overlay */}
        <div style={{
          position: 'absolute', inset: 0,
          background: 'linear-gradient(to top, rgba(0,0,0,0.8) 0%, transparent 50%)',
          pointerEvents: 'none', zIndex: 1,
        }} />

        {/* Reel info */}
        <div style={{
          position: 'absolute', left: 16, right: 76, bottom: 20, color: '#fff', zIndex: 2,
        }}>
          <span className="reel-subject-tag">{reel.subject} · {reel.educationLevel}</span>
          <div style={{ fontWeight: 700, fontSize: '1rem', marginBottom: 4, fontFamily: 'var(--font-display)' }}>{reel.title}</div>
          <div className="row" style={{ gap: 8, alignItems: 'center', marginBottom: 8 }}>
            <Avatar name={creator?.displayName ?? reel.userId} size={32} />
            <span style={{ fontWeight: 600, fontSize: '0.875rem' }}>{creator?.displayName ?? t('common.appName')}</span>
            <span className={`badge ${(creator?.teacherVerificationTier ?? 'none') !== 'none' ? 'badge-gold' : 'badge-neutral'}`} style={{ fontSize: '0.625rem' }}>
              {(creator?.teacherVerificationTier ?? 'none') !== 'none' ? t('classrooms.teacher') : t('reels.creator')}
            </span>
            {creator && creator.id !== user?.id && (
              <button
                className="badge badge-info"
                style={{ border: 'none', cursor: 'pointer', fontWeight: 700 }}
                onClick={(e) => handleFollow(creator.id, e)}
              >+ {t('common.follow')}</button>
            )}
          </div>
          {reel.description && <p style={{ fontSize: '0.8125rem', color: 'rgba(255,255,255,0.85)', margin: 0, lineHeight: 1.4 }}>{reel.description}</p>}
        </div>

        {/* Action buttons */}
        <div style={{
          position: 'absolute', right: 12, bottom: 20, display: 'flex', flexDirection: 'column', gap: 18, zIndex: 2,
        }}>
          <button className="reel-action" onClick={(e) => { e.stopPropagation(); handleLike(reel) }}>
            <span><Icon name="like" size={22} /></span>
            <span>{t('common.like')}</span>
          </button>
          <button className="reel-action" onClick={(e) => { e.stopPropagation(); setSheetReel(reel.id) }}>
            <span><Icon name="comment" size={22} /></span>
            <span>{t('common.comment')}</span>
          </button>
          <button className="reel-action" onClick={(e) => { e.stopPropagation(); setPaused((p) => !p) }}>
            <span><Icon name={paused ? 'play' : 'pause'} size={22} /></span>
            <span>{paused ? t('live.goLive') : t('live.ended')}</span>
          </button>
        </div>

        {/* Progress bar */}
        <div className="reel-progress">
          <div className="reel-progress-fill" style={{ width: paused ? '30%' : '0%', transition: 'width 0.3s' }} />
        </div>
      </div>

      {/* Comments sheet */}
      <Sheet open={!!sheetReel} onClose={() => setSheetReel(null)} title={t('reels.comments')}>
        <div className="stack">
          <Textarea placeholder={t('reels.commentPlaceholder')} value={comments[sheetReel ?? ''] ?? ''} onChange={(e) => setComments((c) => ({ ...c, [sheetReel ?? '']: e.target.value }))} rows={3} />
          <Button full onClick={() => sheetReel && handleComment(sheetReel)}>{t('reels.postComment')}</Button>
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
