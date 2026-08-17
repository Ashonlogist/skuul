import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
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
  const navigate = useNavigate()

  const { data: reels, loading, refresh } = useApiData(() => api.getFeed(user?.id ?? '', {}), [user?.id])
  const userMap = useUserMap()
  const ranked = rankReels(reels, userMap, user)

  const [paused, setPaused] = useState<Record<string, boolean>>({})
  const [muted, setMuted] = useState(true)
  const [liked, setLiked] = useState<Set<string>>(new Set())
  const [sheetReel, setSheetReel] = useState<string | null>(null)
  const [sheetComments, setSheetComments] = useState<ReelComment[]>([])
  const [loadingComments, setLoadingComments] = useState(false)
  const [commentText, setCommentText] = useState('')
  const [progressMap, setProgressMap] = useState<Record<string, number>>({})
  const [activeId, setActiveId] = useState<string | null>(null)

  const containerRef = useRef<HTMLDivElement>(null)
  const videoRefs = useRef<Map<string, HTMLVideoElement>>(new Map())

  // IntersectionObserver
  useEffect(() => {
    const container = containerRef.current
    if (!container || ranked.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const id = entry.target.getAttribute('data-reel-id')
          if (!id) continue
          if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
            setActiveId(id)
          }
        }
      },
      { root: container, threshold: 0.5 }
    )

    container.querySelectorAll('[data-reel-id]').forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [ranked.length])

  // Play/pause based on active reel
  useEffect(() => {
    videoRefs.current.forEach((v, id) => {
      if (id === activeId && !paused[id]) {
        v.muted = muted
        v.play().catch(() => {})
      } else {
        v.pause()
      }
    })
  }, [activeId, paused, muted])

  // Update muted on active video when toggle changes
  useEffect(() => {
    const v = activeId ? videoRefs.current.get(activeId) : undefined
    if (v) v.muted = muted
  }, [muted])

  // Track progress
  useEffect(() => {
    const cleanups: (() => void)[] = []
    videoRefs.current.forEach((v, id) => {
      const onTime = () => {
        if (v.duration) {
          setProgressMap((prev) => ({ ...prev, [id]: (v.currentTime / v.duration) * 100 }))
        }
      }
      v.addEventListener('timeupdate', onTime)
      cleanups.push(() => v.removeEventListener('timeupdate', onTime))
    })
    return () => cleanups.forEach((fn) => fn())
  }, [ranked.length, activeId])

  // Log engagement
  useEffect(() => {
    if (activeId && user) {
      api.logEngagement({ userId: user.id, targetType: 'reel', targetId: activeId, eventType: 'watch', weight: 1 })
    }
  }, [activeId])

  const togglePause = useCallback((id: string) => {
    setPaused((prev) => ({ ...prev, [id]: !prev[id] }))
  }, [])

  const toggleMute = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    setMuted((m) => !m)
  }, [])

  // Keyboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const container = containerRef.current
      if (!container) return
      if (e.key === 'ArrowDown') { e.preventDefault(); container.scrollBy({ top: container.clientHeight, behavior: 'smooth' }) }
      if (e.key === 'ArrowUp') { e.preventDefault(); container.scrollBy({ top: -container.clientHeight, behavior: 'smooth' }) }
      if (e.key === ' ' && activeId) { e.preventDefault(); togglePause(activeId) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [activeId, togglePause])

  const handleLike = useCallback(async (r: Reel) => {
    if (!user) return
    setLiked((prev) => { const next = new Set(prev); next.has(r.id) ? next.delete(r.id) : next.add(r.id); return next })
    api.likeReel(user.id, r.id)
  }, [user?.id])

  const handleFollow = useCallback(async (cid: string, e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    if (!user) return toast(t('common.loginRequired') ?? 'Please sign in', 'error')
    const res = await api.follow(user.id, cid, 'creator')
    if (res.ok) { toast(t('reels.followed'), 'success'); refresh() }
    else toast(res.error ?? 'Failed to follow', 'error')
  }, [user?.id])

  const openComments = useCallback(async (reelId: string) => {
    setSheetReel(reelId)
    setLoadingComments(true)
    const res = await api.listReelComments(reelId)
    setSheetComments(res.ok && res.data ? res.data : [])
    setLoadingComments(false)
  }, [])

  const handleComment = useCallback(async (reelId: string) => {
    if (!commentText.trim()) return
    const res = await api.commentOnReel(user?.id ?? '', reelId, commentText)
    if (res.ok) {
      toast(t('reels.commented'), 'success')
      setCommentText('')
      openComments(reelId)
      refresh()
    } else toast(res.error ?? 'Failed', 'error')
  }, [user?.id, commentText])

  if (loading) {
    return (
      <div className="reels-fullscreen">
        <div className="reels-topbar" style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5 }}>
          <button onClick={() => navigate(-1)} style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'grid', placeItems: 'center', color: '#fff', cursor: 'pointer' }}>
            <Icon name="back" size={18} />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', gap: 16 }}>
          <Spinner />
          <span style={{ color: 'var(--text-3)', fontSize: '0.875rem' }}>{t('common.loading')}</span>
        </div>
      </div>
    )
  }

  if (ranked.length === 0) {
    return (
      <div className="reels-fullscreen">
        <div className="reels-topbar" style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 5 }}>
          <button onClick={() => navigate(-1)} style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'grid', placeItems: 'center', color: '#fff', cursor: 'pointer' }}>
            <Icon name="back" size={18} />
          </button>
        </div>
        <div className="reels-empty">
          <div style={{ width: 80, height: 80, borderRadius: '50%', margin: '0 auto 20px', background: 'linear-gradient(135deg, var(--primary-light), var(--accent-light))', display: 'grid', placeItems: 'center' }}>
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

  return (
    <div className="reels-fullscreen">
      <div className="reels-scroll" ref={containerRef}>
        {ranked.map((reel) => {
          const creator = reel.userId ? userMap.get(reel.userId) : undefined
          const isPaused = paused[reel.id] ?? false
          const progress = progressMap[reel.id] ?? 0

          return (
            <div className="reels-snap" key={reel.id} data-reel-id={reel.id}>
              <ReelVideo
                reel={reel}
                muted={muted}
                isPaused={isPaused}
                onRef={(el) => { if (el) videoRefs.current.set(reel.id, el) }}
              />

              <div className="reels-gradient-top" />
              <div className="reels-gradient-bottom" />

              {/* Tap zone */}
              <div className="reels-tap-zone" onClick={() => togglePause(reel.id)} />

              {/* Top bar */}
              <div className="reels-topbar">
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <button onClick={() => navigate(-1)} style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'grid', placeItems: 'center', color: '#fff', cursor: 'pointer' }}>
                    <Icon name="back" size={18} />
                  </button>
                  <span style={{ background: 'var(--accent)', color: '#4A3200', fontSize: '0.625rem', fontWeight: 800, padding: '3px 10px', borderRadius: 'var(--r-full)' }}>{reel.subject}</span>
                  <span style={{ fontSize: '0.6875rem', color: 'rgba(255,255,255,0.7)', fontWeight: 500 }}>{reel.educationLevel}</span>
                </div>
                <div className="row" style={{ gap: 8, alignItems: 'center' }}>
                  <button onClick={toggleMute} style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'grid', placeItems: 'center', color: '#fff', cursor: 'pointer' }}>
                    <Icon name={muted ? 'mute' : 'audio'} size={18} />
                  </button>
                  <Link to="/reels/upload" style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)', border: 'none', borderRadius: '50%', width: 36, height: 36, display: 'grid', placeItems: 'center', color: '#fff', cursor: 'pointer', textDecoration: 'none' }}>
                    <Icon name="plus" size={18} />
                  </Link>
                </div>
              </div>

              {/* Bottom info */}
              <div className="reels-bottom">
                <div className="reels-info">
                  <h3 className="reels-title">{reel.title}</h3>
                  {reel.description && <p className="reels-desc">{reel.description}</p>}
                  <div className="reels-creator-row">
                    <Avatar name={creator?.displayName ?? reel.userId} size={36} />
                    <div className="reels-creator-info">
                      <span className="reels-creator-name">{creator?.displayName ?? 'Creator'}</span>
                      <span className="reels-creator-tier">{(creator?.teacherVerificationTier ?? 'none') !== 'none' ? 'Verified Teacher' : 'Creator'}</span>
                    </div>
                    {creator && creator.id !== user?.id && (
                      <button className="reels-follow-btn" onClick={(e) => handleFollow(creator.id, e)}>+ {t('common.follow')}</button>
                    )}
                  </div>
                </div>
              </div>

              {/* Side actions — positioned relative to reels-snap */}
              <div className="reels-side-actions">
                <button className={`reels-side-btn ${liked.has(reel.id) ? 'reels-side-liked' : ''}`} onClick={(e) => { e.stopPropagation(); handleLike(reel) }}>
                  <Icon name="like" size={24} /><span>{t('common.like')}</span>
                </button>
                <button className="reels-side-btn" onClick={(e) => { e.stopPropagation(); openComments(reel.id) }}>
                  <Icon name="comment" size={24} /><span>{t('common.comment')}</span>
                </button>
                <button className="reels-side-btn" onClick={(e) => { e.stopPropagation(); togglePause(reel.id) }}>
                  <Icon name={isPaused ? 'play' : 'pause'} size={24} /><span>{isPaused ? 'Play' : 'Pause'}</span>
                </button>
              </div>

              {/* Progress */}
              <div className="reels-progress"><div className="reels-progress-fill" style={{ width: `${progress}%` }} /></div>
            </div>
          )
        })}
      </div>

      <Sheet open={!!sheetReel} onClose={() => setSheetReel(null)} title={t('reels.comments')}>
        <div className="stack" style={{ gap: 12 }}>
          {loadingComments ? (
            <div style={{ display: 'flex', justifyContent: 'center', padding: 20 }}><Spinner /></div>
          ) : sheetComments.length === 0 ? (
            <p style={{ textAlign: 'center', color: 'var(--text-3)', fontSize: '0.875rem', padding: 20 }}>No comments yet. Be the first!</p>
          ) : (
            <div style={{ maxHeight: 300, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 12 }}>
              {sheetComments.map((c) => {
                const commenter = userMap.get(c.userId)
                return (
                  <div key={c.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                    <Avatar name={commenter?.displayName ?? c.userId} size={28} />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 600 }}>{commenter?.displayName ?? 'User'}</div>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--text-2)', lineHeight: 1.4, marginTop: 2 }}>{c.body}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            <Textarea placeholder={t('reels.commentPlaceholder')} value={commentText} onChange={(e) => setCommentText(e.target.value)} rows={2} />
            <Button full onClick={() => sheetReel && handleComment(sheetReel)} style={{ marginTop: 8 }}>{t('reels.postComment')}</Button>
          </div>
        </div>
      </Sheet>
    </div>
  )
}

function getVideoEmbed(url: string): { type: 'youtube' | 'tiktok' | 'instagram' | 'facebook' | 'vimeo' | 'native'; id: string } | null {
  if (!url) return null
  // YouTube
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/)
  if (yt) return { type: 'youtube', id: yt[1] }
  // TikTok
  const tt = url.match(/(?:tiktok\.com\/@[^/]+\/video\/|vm\.tiktok\.com\/)(\d+)/)
  if (tt) return { type: 'tiktok', id: tt[1] }
  // Instagram reels/posts
  const ig = url.match(/instagram\.com\/(?:reel|p)\/([a-zA-Z0-9_-]+)/)
  if (ig) return { type: 'instagram', id: ig[1] }
  // Facebook watch/videos
  const fb = url.match(/(?:facebook\.com\/watch\?v=|fb\.watch\/|facebook\.com\/[^/]+\/videos\/)(\d+)/)
  if (fb) return { type: 'facebook', id: fb[1] }
  // Vimeo
  const vm = url.match(/(?:vimeo\.com\/|player\.vimeo\.com\/video\/)(\d+)/)
  if (vm) return { type: 'vimeo', id: vm[1] }
  return null
}

function ReelVideo({ reel, muted, isPaused, onRef }: { reel: Reel; muted: boolean; isPaused: boolean; onRef: (el: HTMLVideoElement | null) => void }) {
  const embed = reel.videoUrl ? getVideoEmbed(reel.videoUrl) : null

  if (embed?.type === 'youtube') {
    return (
      <iframe
        src={`https://www.youtube.com/embed/${embed.id}?playsinline=1&rel=0&modestbranding=1`}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        title={reel.title}
      />
    )
  }

  if (embed?.type === 'tiktok') {
    return (
      <iframe
        src={`https://www.tiktok.com/embed/v2/${embed.id}`}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        title={reel.title}
      />
    )
  }

  if (embed?.type === 'instagram') {
    return (
      <iframe
        src={`https://www.instagram.com/p/${embed.id}/embed/`}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        title={reel.title}
      />
    )
  }

  if (embed?.type === 'facebook') {
    return (
      <iframe
        src={`https://www.facebook.com/plugins/video.php?href=https://www.facebook.com/watch/?v=${embed.id}&show_text=false`}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        title={reel.title}
      />
    )
  }

  if (embed?.type === 'vimeo') {
    return (
      <iframe
        src={`https://player.vimeo.com/video/${embed.id}?autoplay=0&muted=1`}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', border: 'none' }}
        allow="autoplay; encrypted-media; picture-in-picture"
        allowFullScreen
        title={reel.title}
      />
    )
  }

  return (
    <video
      ref={onRef}
      src={reel.videoUrl}
      loop
      playsInline
      muted={muted}
      className="reels-video"
      preload="metadata"
    />
  )
}

function rankReels(reels: Reel[] | undefined, creators: Map<string, any>, user: any) {
  if (!reels || !user) return []
  return rankFeed(
    { viewer: { id: user.id, educationLevel: user.educationLevel, program: user.program, schoolId: user.schoolId }, reels, creators, engagementEvents: [], follows: [] },
    undefined,
    30,
  )
}
