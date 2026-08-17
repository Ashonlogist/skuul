import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData, useUserMap } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Icon, toast, Sheet, Textarea, Button, Spinner } from '../../components/ui'
import { api } from '../../lib/useData'
import { rankFeed } from '../../lib/ranking/recommender'
import type { Reel, ReelComment } from '../../lib/types'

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
  const [sheetComments, setSheetComments] = useState<ReelComment[]>([])
  const [loadingComments, setLoadingComments] = useState(false)
  const [liked, setLiked] = useState<Set<string>>(new Set())
  const [progress, setProgress] = useState(0)

  const reel = ranked[idx]
  const containerRef = useRef<HTMLDivElement>(null)
  const touchStart = useRef<{ y: number; time: number } | null>(null)
  const scrollCooldown = useRef(false)

  // Video playback
  useEffect(() => {
    const v = videoRef.current
    if (!v || !reel) return
    v.muted = false
    paused ? v.pause() : v.play().catch(() => {})
    setProgress(0)
  }, [reel, idx, paused])

  // Progress tracking
  useEffect(() => {
    const v = videoRef.current
    if (!v) return
    const onTime = () => { if (v.duration) setProgress((v.currentTime / v.duration) * 100) }
    v.addEventListener('timeupdate', onTime)
    return () => v.removeEventListener('timeupdate', onTime)
  }, [reel?.id])

  // Keyboard navigation
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); goNext() }
      if (e.key === 'ArrowUp') { e.preventDefault(); goPrev() }
      if (e.key === ' ') { e.preventDefault(); setPaused((p) => !p) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [ranked.length, idx])

  // Mouse wheel navigation
  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (scrollCooldown.current) return
      if (Math.abs(e.deltaY) < 30) return
      scrollCooldown.current = true
      setTimeout(() => { scrollCooldown.current = false }, 600)
      if (e.deltaY > 0) goNext()
      else goPrev()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [ranked.length, idx])

  // Touch swipe navigation
  useEffect(() => {
    const el = containerRef.current
    if (!el) return

    const onTouchStart = (e: TouchEvent) => {
      touchStart.current = { y: e.touches[0].clientY, time: Date.now() }
    }

    const onTouchEnd = (e: TouchEvent) => {
      if (!touchStart.current) return
      const dy = touchStart.current.y - e.changedTouches[0].clientY
      const dt = Date.now() - touchStart.current.time
      touchStart.current = null
      if (Math.abs(dy) < 40 || dt > 800) return
      if (dy > 0) goNext()
      else goPrev()
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchend', onTouchEnd)
    }
  }, [ranked.length, idx])

  const goNext = useCallback(() => setIdx((i) => Math.min(i + 1, ranked.length - 1)), [ranked.length])
  const goPrev = useCallback(() => setIdx((i) => Math.max(i - 1, 0)), [])

  // Engagement tracking
  useEffect(() => {
    if (reel && user) api.logEngagement({ userId: user.id, targetType: 'reel', targetId: reel.id, eventType: 'watch', weight: 1 })
  }, [reel?.id])

  // Like
  const handleLike = useCallback(async (r: Reel) => {
    if (!user || !r) return
    setLiked((prev) => { const next = new Set(prev); next.has(r.id) ? next.delete(r.id) : next.add(r.id); return next })
    const res = await api.likeReel(user.id, r.id)
    if (res.ok) refresh()
  }, [user?.id])

  // Follow
  const handleFollow = useCallback(async (cid: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!user) return
    const res = await api.follow(user.id, cid, 'creator')
    if (res.ok) {
      toast(t('reels.followed'), 'success')
      refresh()
    } else {
      toast(res.error ?? 'Failed to follow', 'error')
    }
  }, [user?.id])

  // Open comments sheet
  const openComments = useCallback(async (reelId: string) => {
    setSheetReel(reelId)
    setLoadingComments(true)
    const res = await api.listReelComments(reelId)
    setSheetComments(res.ok && res.data ? res.data : [])
    setLoadingComments(false)
  }, [])

  // Post comment
  const handleComment = useCallback(async (reelId: string) => {
    const body = comments[reelId] ?? ''
    if (!body.trim()) return
    const res = await api.commentOnReel(user?.id ?? '', reelId, body)
    if (res.ok) {
      toast(t('reels.commented'), 'success')
      setComments((c) => ({ ...c, [reelId]: '' }))
      openComments(reelId)
      refresh()
    } else {
      toast(res.error ?? 'Failed to comment', 'error')
    }
  }, [user?.id, comments])

  // Empty state
  if (!reel) {
    return (
      <div className="page" style={{ paddingTop: 24 }}>
        <div style={{
          background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))',
          color: '#fff', borderRadius: 'var(--r-lg)', padding: '24px 20px', marginBottom: 20,
        }}>
          <div className="row between" style={{ alignItems: 'center' }}>
            <div>
              <h1 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>{t('nav.reels')}</h1>
              <p style={{ margin: '4px 0 0', fontSize: '0.8125rem', color: 'rgba(255,255,255,0.7)' }}>{t('reels.forYou')}</p>
            </div>
            <Link to="/reels/upload" className="btn btn-sm" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', backdropFilter: 'blur(8px)' }}>
              <Icon name="plus" size={16} /> {t('reels.upload')}
            </Link>
          </div>
        </div>
        <div className="empty-state" style={{ marginTop: 60 }}>
          <div style={{
            width: 80, height: 80, borderRadius: '50%', margin: '0 auto 20px',
            background: 'linear-gradient(135deg, var(--primary-light), var(--accent-light))',
            display: 'grid', placeItems: 'center',
          }}>
            <Icon name="reels" size={36} />
          </div>
          <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.125rem' }}>{t('reels.emptyTitle')}</h3>
          <p style={{ color: 'var(--text-2)', fontSize: '0.875rem', maxWidth: 280, margin: '8px auto 20px', lineHeight: 1.5 }}>{t('reels.emptyBody')}</p>
          <Link to="/reels/upload" className="btn btn-primary btn-md" style={{ borderRadius: 'var(--r-full)' }}>
            <Icon name="plus" size={18} /> {t('reels.upload')}
          </Link>
        </div>
      </div>
    )
  }

  const creator = reel.userId ? userMap.get(reel.userId) : undefined

  return (
    <>
      <div className="reels-feed" ref={containerRef}>
        {/* Main video card */}
        <div className="reels-card">
          <div className="reels-stage" onClick={() => setPaused((p) => !p)}>
            <video
              key={reel.id}
              ref={videoRef}
              src={reel.videoUrl}
              loop
              playsInline
              className="reels-video"
              preload="metadata"
            />

            {/* Gradient overlays */}
            <div className="reels-gradient-top" />
            <div className="reels-gradient-bottom" />

            {/* Pause indicator */}
            {paused && (
              <div className="reels-pause-overlay">
                <div className="reels-pause-icon">
                  <Icon name="play" size={28} />
                </div>
              </div>
            )}

            {/* Top bar */}
            <div className="reels-topbar">
              <div className="row" style={{ gap: 10, alignItems: 'center' }}>
                <span style={{
                  background: 'var(--accent)', color: '#4A3200', fontSize: '0.625rem', fontWeight: 800,
                  padding: '3px 10px', borderRadius: 'var(--r-full)', letterSpacing: 0.5,
                }}>{reel.subject}</span>
                <span style={{ fontSize: '0.75rem', color: 'rgba(255,255,255,0.7)', fontWeight: 500 }}>
                  {reel.educationLevel}
                </span>
              </div>
              {ranked.length > 1 && (
                <span style={{
                  background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)',
                  fontSize: '0.6875rem', fontWeight: 700, color: '#fff',
                  padding: '4px 10px', borderRadius: 'var(--r-full)',
                }}>{idx + 1} / {ranked.length}</span>
              )}
            </div>

            {/* Bottom info */}
            <div className="reels-bottom">
              <div className="reels-info">
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#fff', fontFamily: 'var(--font-display)' }}>
                  {reel.title}
                </h3>
                {reel.description && (
                  <p style={{ margin: '6px 0 0', fontSize: '0.8125rem', color: 'rgba(255,255,255,0.8)', lineHeight: 1.4 }}>
                    {reel.description}
                  </p>
                )}
                <div className="row" style={{ gap: 10, alignItems: 'center', marginTop: 10 }}>
                  <Avatar name={creator?.displayName ?? reel.userId} size={34} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#fff' }}>
                      {creator?.displayName ?? 'Creator'}
                    </div>
                    <div style={{ fontSize: '0.6875rem', color: 'rgba(255,255,255,0.6)' }}>
                      {(creator?.teacherVerificationTier ?? 'none') !== 'none' ? 'Verified Teacher' : 'Creator'}
                    </div>
                  </div>
                  {creator && creator.id !== user?.id && (
                    <button
                      className="reels-follow-btn"
                      onClick={(e) => handleFollow(creator.id, e)}
                    >+ {t('common.follow')}</button>
                  )}
                </div>
              </div>
            </div>

            {/* Action buttons */}
            <div className="reels-actions">
              <button className={`reels-action-btn ${liked.has(reel.id) ? 'reels-action-liked' : ''}`} onClick={(e) => { e.stopPropagation(); handleLike(reel) }}>
                <div className="reels-action-circle">
                  <Icon name="like" size={20} />
                </div>
                <span>{t('common.like')}</span>
              </button>
              <button className="reels-action-btn" onClick={(e) => { e.stopPropagation(); openComments(reel.id) }}>
                <div className="reels-action-circle">
                  <Icon name="comment" size={20} />
                </div>
                <span>{t('common.comment')}</span>
              </button>
              <button className="reels-action-btn" onClick={(e) => { e.stopPropagation(); setPaused((p) => !p) }}>
                <div className="reels-action-circle">
                  <Icon name={paused ? 'play' : 'pause'} size={20} />
                </div>
                <span>{paused ? 'Play' : 'Pause'}</span>
              </button>
            </div>
          </div>

          {/* Progress bar */}
          <div className="reels-progress">
            <div className="reels-progress-fill" style={{ width: `${progress}%` }} />
          </div>
        </div>

        {/* Navigation arrows */}
        {ranked.length > 1 && (
          <>
            {idx > 0 && (
              <button className="reels-nav-btn reels-nav-up" onClick={goPrev}>
                <Icon name="like" size={20} />
              </button>
            )}
            {idx < ranked.length - 1 && (
              <button className="reels-nav-btn reels-nav-down" onClick={goNext}>
                <Icon name="like" size={20} />
              </button>
            )}
          </>
        )}
      </div>

      {/* Comments sheet */}
      <Sheet open={!!sheetReel} onClose={() => setSheetReel(null)} title={t('reels.comments')}>
        <div className="stack" style={{ gap: 12 }}>
          {loadingComments ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 20 }}>
              <Spinner />
            </div>
          ) : sheetComments.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-3)', fontSize: '0.875rem', padding: 20 }}>
              {t('reels.noComments') ?? 'No comments yet. Be the first!'}
            </p>
          ) : (
            <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12, paddingRight: 4 }}>
              {sheetComments.map((c) => {
                const commenter = userMap.get(c.userId)
                return (
                  <div key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <Avatar name={commenter?.displayName ?? c.userId} size={28} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text)' }}>
                        {commenter?.displayName ?? 'User'}
                      </div>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--text-2)', lineHeight: 1.4, marginTop: 2 }}>
                        {c.body}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <Textarea
              placeholder={t('reels.commentPlaceholder')}
              value={comments[sheetReel ?? ''] ?? ''}
              onChange={(e) => setComments((c) => ({ ...c, [sheetReel ?? '']: e.target.value }))}
              rows={2}
            />
            <Button full onClick={() => sheetReel && handleComment(sheetReel)} style={{ marginTop: 8 }}>
              {t('reels.postComment')}
            </Button>
          </div>
        </div>
      </Sheet>
    </>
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
