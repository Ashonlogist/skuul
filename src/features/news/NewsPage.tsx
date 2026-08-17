import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { Card, EmptyState, Icon } from '../../components/ui'
import { api } from '../../lib/useData'
import { Markdown } from '../../lib/markdown'

export function NewsPage() {
  const { t } = useTranslation()
  const { data: news, loading } = useApiData(() => api.listNews(), [])

  return (
    <div className="page animate-fade-in">
      <div style={{
        background: 'linear-gradient(160deg, var(--blue-100), var(--blue-800))',
        color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14,
      }}>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ marginTop: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>
              {t('nav.news')}
            </h1>
            <p style={{ marginBottom: 0, fontSize: '0.8125rem', color: 'rgba(255,255,255,0.8)' }}>
              {t('news.emptyBody')}
            </p>
          </div>
          <span className="module-icon" style={{ background: 'var(--blue-100)', color: 'var(--blue-800)' }}>
            <Icon name="news" size={20} />
          </span>
        </div>
      </div>

      <div className="section-title">{t('nav.news')}</div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {news && news.length === 0 && (
        <EmptyState
          icon="news"
          title={t('news.emptyTitle')}
          body={t('news.emptyBody')}
        />
      )}
      {news?.map((n) => (
        <Link key={n.id} to={`/news/${n.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: 'var(--blue-100)', color: 'var(--blue-800)' }}>
              <Icon name="news" size={20} />
            </span>
            <div className="card-body">
              <div className="card-title" style={{ fontSize: 16 }}>{n.title}</div>
              <div className="meta" style={{ marginTop: 6 }}>
                <span className={`badge ${n.isPinned ? 'badge-danger' : 'badge-info'}`}>{n.isPinned ? t('news.pinned') : n.category}</span>
                <span>{new Date(n.createdAt).toLocaleDateString()}</span>
              </div>
              <div style={{ marginTop: 8 }}>
                <Markdown source={n.bodyMarkdown} />
              </div>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  )
}
