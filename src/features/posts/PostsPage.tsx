import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData, useUserMap } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, Icon, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'

export function PostsPage() {
  const { t } = useTranslation()
  const { data, loading } = useApiData(() => api.listPosts({}), [])
  const userMap = useUserMap()

  return (
    <div className="page">
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 className="page-title" style={{ fontSize: 18 }}>{t('nav.posts')}</h2>
        <Link to="/posts/new" className="btn btn-primary btn-sm"><Icon name="plus" size={16} /> {t('posts.write')}</Link>
      </div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {data && data.length === 0 && (
        <EmptyState icon="posts" title="No long-form posts yet" body="Deep dives, study guides and essays from skuuldents land here." action={<Link to="/posts/new" className="btn btn-primary btn-md">{t('posts.write')}</Link>} />
      )}
      {data?.filter((p) => p.status === 'published').map((p) => {
        const author = userMap.get(p.userId)
        return (
          <Link key={p.id} to={`/posts/${p.id}`} style={{ textDecoration: 'none' }}>
            <Card className="card-tappable" style={{ marginBottom: 12 }}>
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
