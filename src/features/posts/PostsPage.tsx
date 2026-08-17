import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData, useUserMap } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, Icon, EmptyState, toast } from '../../components/ui'
import { api } from '../../lib/useData'

export function PostsPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const { data, loading, refresh } = useApiData(() => api.listPosts({}), [])
  const userMap = useUserMap()

  async function deletePost(postId: string) {
    if (!user) return
    if (!window.confirm('Delete this post?')) return
    const res = await api.deletePost(user.id, postId)
    if (res.ok) { toast('Post deleted', 'success'); refresh() }
    else toast(res.error ?? 'Failed to delete', 'error')
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(160deg, var(--teal-soft), var(--teal))', color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="module-icon" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}><Icon name="posts" size={20} /></span>
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', margin: 0 }}>{t('nav.posts')}</h2>
          </div>
          <Link to="/posts/new" className="btn btn-primary btn-sm" style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff' }}><Icon name="plus" size={16} /> {t('posts.write')}</Link>
        </div>
      </div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {data && data.length === 0 && (
        <EmptyState icon="posts" title={t('posts.emptyTitle')} body={t('posts.emptyBody')} action={<Link to="/posts/new" className="btn btn-primary btn-md">{t('posts.write')}</Link>} />
      )}
      {data?.filter((p) => p.status === 'published').map((p) => {
        const author = userMap.get(p.userId)
        return (
          <Link key={p.id} to={`/posts/${p.id}`} style={{ textDecoration: 'none' }}>
            <Card className="card-tappable" style={{ marginBottom: 12, position: 'relative' }}>
              {p.userId === user?.id && (
                <button
                  onClick={(e) => { e.preventDefault(); e.stopPropagation(); deletePost(p.id) }}
                  className="btn btn-sm"
                  style={{ position: 'absolute', top: 8, right: 8, background: 'var(--red-soft)', color: 'var(--red)', border: 'none', borderRadius: 8, padding: '4px 8px', zIndex: 1 }}
                >
                  <Icon name="close" size={14} />
                </button>
              )}
              {p.coverImageUrl && <img src={p.coverImageUrl} alt="" style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 12 }} />}
              <div style={{ marginTop: 8 }}>
                <div className="card-title" style={{ fontSize: 16 }}>{p.title}</div>
                <div className="meta" style={{ marginTop: 6 }}>
                  <span className="small">{author?.displayName ?? 'Skuuldent'}</span>
                  <span>· {new Date(p.createdAt).toLocaleDateString()}</span>
                </div>
                {p.tags?.slice(0, 3).map((tag) => <span key={tag} className="badge badge-neutral" style={{ marginRight: 6, marginTop: 8 }}>#{tag}</span>)}
              </div>
            </Card>
          </Link>
        )
      })}
    </div>
  )
}
