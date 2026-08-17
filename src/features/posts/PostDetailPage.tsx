import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData, useUserMap } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Button, Card, Icon, Input, Spinner, Textarea, toast, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'
import { Markdown } from '../../lib/markdown'

export function PostDetailPage({ create = false }: { create?: boolean }) {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const user = useAppStore((s) => s.user)

  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [tags, setTags] = useState('')
  const [busy, setBusy] = useState(false)

  const { data: post, loading } = useApiData(() => (id ? api.getPost(id) : Promise.resolve({ ok: true, data: undefined })), [id])
  const userMap = useUserMap()
  const { data: subscribed } = useApiData(() => (post ? api.listSubscribers(post.userId) : Promise.resolve({ ok: true, data: [] })), [post?.userId])

  if (create) {
    async function submit(e: React.FormEvent) {
      e.preventDefault()
      if (!user) return
      setBusy(true)
      const res = await api.createPost(user.id, { title, bodyMarkdown: body, tags: tags.split(',').map((s) => s.trim()).filter(Boolean), status: 'published', visibility: 'public' })
      setBusy(false)
      if (!res.ok || !res.data) return toast(res.error ?? 'Failed', 'error')
      toast(t('posts.published'), 'success')
      navigate(`/posts/${res.data.id}`)
    }
    return (
      <div className="page animate-fade-in">
        <div style={{ background: 'linear-gradient(135deg, var(--teal-700), var(--teal-500))', borderRadius: 14, padding: '20px 16px', marginBottom: 16, color: '#fff' }}>
          <div className="row" style={{ gap: 8 }}>
            <button className="icon-btn" style={{ color: '#fff' }} onClick={() => navigate(-1)}><Icon name="back" size={20} /></button>
            <h2 className="page-title" style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)' }}>{t('posts.write')}</h2>
          </div>
        </div>
        <form onSubmit={submit} className="stack">
          <Card>
            <Input label={t('common.title')} value={title} onChange={(e) => setTitle(e.target.value)} required />
            <Textarea label={t('posts.bodyLabel')} value={body} onChange={(e) => setBody(e.target.value)} rows={10} required />
            <Input label={t('posts.tagsLabel')} placeholder={t('posts.tagsPlaceholder')} value={tags} onChange={(e) => setTags(e.target.value)} />
          </Card>
          <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('posts.publish')}</Button>
        </form>
      </div>
    )
  }

  if (loading) return <Spinner />
  if (!post) return <div className="page animate-fade-in"><EmptyState icon="posts" title={t('common.notFound')} /></div>

  const author = userMap.get(post.userId)
  const isSub = (subscribed ?? []).some((s) => s.subscriberId === user?.id)

  async function subscribe() {
    if (!user || !post) return
    const res = await api.subscribeToAuthor(user.id, post.userId)
    if (res.ok) toast(t('posts.subscribed'), 'success')
    else toast(res.error ?? 'Failed', 'error')
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(135deg, var(--teal-700), var(--teal-500))', borderRadius: 14, padding: '20px 16px', marginBottom: 16, color: '#fff' }}>
        <div className="row" style={{ gap: 8, marginBottom: 8 }}>
          <Link to="/posts" className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)' }}>{post.title}</h2>
        </div>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <Avatar name={author?.displayName ?? post.userId} size={34} />
          <div>
            <div className="small" style={{ fontWeight: 700, color: '#fff' }}>{author?.displayName ?? 'Skuuldent'}</div>
            <div className="small" style={{ color: 'rgba(255,255,255,0.85)' }}>{new Date(post.createdAt).toLocaleDateString()}</div>
          </div>
          {user && user.id !== post.userId && !isSub && (
            <button className="badge badge-gold" style={{ border: 'none', marginLeft: 'auto' }} onClick={subscribe}>+ {t('posts.subscribe')}</button>
          )}
          {isSub && <span className="badge badge-success" style={{ marginLeft: 'auto' }}>✓ {t('posts.subscribedBadge')}</span>}
        </div>
      </div>

      <Card style={{ marginBottom: 12 }}>
        <Markdown source={post.bodyMarkdown} />
      </Card>
      <div className="wrap row" style={{ gap: 6 }}>
        {post.tags?.map((tag) => <span key={tag} className="badge badge-neutral">#{tag}</span>)}
      </div>
    </div>
  )
}
