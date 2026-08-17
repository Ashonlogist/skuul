import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData, useUserMap } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Button, Card, Icon, Spinner, Textarea, toast } from '../../components/ui'
import { api } from '../../lib/useData'

export function ClubDetailPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const user = useAppStore((s) => s.user)
  const userMap = useUserMap()

  const { data: club, loading } = useApiData(() => api.getClub(id), [id])
  const { data: members, refresh: refMembers } = useApiData(() => api.listClubMembers(id), [id])
  const { data: posts, refresh } = useApiData(() => api.listClubPosts(id), [id])

  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)

  if (loading) return <Spinner />
  if (!club) return <div className="page animate-fade-in">{t('clubs.notFound')}</div>

  const isMember = (members ?? []).some((m) => m.userId === user?.id)
  const isAdmin = (members ?? []).some((m) => m.userId === user?.id && m.role === 'admin')

  async function join() {
    if (!user || !club) return
    const res = await api.joinClub(user.id, club.id)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    toast(t('clubs.joined'), 'success')
    refMembers()
  }

  async function post(e: React.FormEvent) {
    e.preventDefault()
    if (!user || !club) return
    setBusy(true)
    const res = await api.postToClub(user.id, club.id, body)
    setBusy(false)
    if (!res.ok) return toast(res.error ?? 'Failed', 'error')
    setBody(''); toast(t('clubs.posted'), 'success'); refresh()
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(135deg, var(--pink-600), var(--pink-500))', borderRadius: 14, padding: '16px 18px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 12 }}>
        <Link to="/clubs" className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
        <h2 style={{ fontSize: '1.25rem', margin: 0, fontFamily: 'var(--font-display)', color: '#fff' }}>{club.name}</h2>
      </div>

      <Card style={{ marginBottom: 12 }}>
        <p style={{ margin: 0 }}>{club.description}</p>
        <div className="meta" style={{ marginTop: 8 }}>
          <span className={`badge ${club.affiliationStatus === 'school_approved' ? 'badge-success' : 'badge-warn'}`}>{club.affiliationStatus}</span>
          <span>{t('clubs.memberCount', { count: members?.length ?? 0 })}</span>
        </div>
        {!isMember && <Button variant="primary" full size="md" onClick={join} style={{ marginTop: 10 }}>{t('clubs.join')}</Button>}
        {isMember && <div className="badge badge-success" style={{ marginTop: 10 }}>✓ {t('clubs.member')} {isAdmin && '· admin'}</div>}
      </Card>

      <div className="section-title">{t('clubs.membersSection')}</div>
      <div className="wrap row" style={{ gap: 10, marginBottom: 14 }}>
        {(members ?? []).slice(0, 12).map((m) => {
          const u = userMap.get(m.userId)
          return (
            <div key={m.id} style={{ textAlign: 'center' }}>
              <Avatar name={u?.displayName ?? m.userId} size={38} />
              <div className="small" style={{ fontSize: 10, maxWidth: 60, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u?.displayName ?? t('clubs.memberFallback')}</div>
            </div>
          )
        })}
      </div>

      <div className="section-title">{t('clubs.posts')}</div>
      {posts?.map((p) => {
        const author = userMap.get(p.userId)
        return (
          <Card key={p.id} className="card-row" style={{ marginBottom: 10, alignItems: 'flex-start' }}>
            <Avatar name={author?.displayName ?? p.userId} size={32} />
            <div className="card-body">
              <div className="meta" style={{ marginBottom: 4 }}>
                <strong>{author?.displayName ?? t('clubs.memberFallback')}</strong> · {new Date(p.createdAt).toLocaleDateString()}
              </div>
              <p style={{ margin: 0 }}>{p.body}</p>
            </div>
          </Card>
        )
      })}
      {posts && posts.length === 0 && <Card className="muted small" style={{ textAlign: 'center' }}>{t('clubs.noPosts')}</Card>}

      {isMember && (
        <form onSubmit={post} className="stack" style={{ marginTop: 14 }}>
          <Card>
            <Textarea label={t('clubs.newPostLabel')} value={body} onChange={(e) => setBody(e.target.value)} rows={3} placeholder={t('clubs.newPostPlaceholder')} required />
          </Card>
          <Button type="submit" full size="md" disabled={busy}>{busy ? '…' : t('clubs.post')}</Button>
        </form>
      )}
    </div>
  )
}
