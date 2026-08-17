import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData, useUserMap } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Card, Icon, Spinner, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'
import { Markdown } from '../../lib/markdown'

export function NewsDetailPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const user = useAppStore((s) => s.user)

  const { data: news, loading } = useApiData(() => api.getNews(id), [id])
  const userMap = useUserMap()

  if (loading) return <Spinner />
  if (!news) return <div className="page animate-fade-in"><EmptyState icon="news" title={t('common.notFound')} /></div>

  const author = userMap.get(news.createdByUserId)

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(135deg, var(--blue-700), var(--blue-500))', borderRadius: 14, padding: '20px 16px', marginBottom: 16, color: '#fff' }}>
        <div className="row" style={{ gap: 8, marginBottom: 8 }}>
          <Link to="/news" className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
          <h2 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)' }}>{news.title}</h2>
        </div>
        <div className="row" style={{ gap: 8, alignItems: 'center' }}>
          <Avatar name={author?.displayName ?? news.createdByUserId} size={34} />
          <div>
            <div className="small" style={{ fontWeight: 700, color: '#fff' }}>{author?.displayName ?? 'Skuuldent'}</div>
            <div className="small" style={{ color: 'rgba(255,255,255,0.85)' }}>{new Date(news.createdAt).toLocaleDateString()}</div>
          </div>
        </div>
      </div>

      <div className="wrap row" style={{ gap: 6, marginBottom: 12 }}>
        <span className={`badge badge-${news.category === 'scholarship' ? 'success' : news.category === 'competition' ? 'gold' : 'neutral'}`}>{news.category.replace('_', ' ')}</span>
        {news.isPinned && <span className="badge badge-warn">Pinned</span>}
      </div>

      <Card style={{ marginBottom: 12 }}>
        <Markdown source={news.bodyMarkdown} />
      </Card>
    </div>
  )
}
