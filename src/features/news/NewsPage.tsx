import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'
import { Markdown } from '../../lib/markdown'

export function NewsPage() {
  const { t } = useTranslation()
  const { data: news, loading } = useApiData(() => api.listNews(), [])

  return (
    <div className="page">
      <h2 className="page-title" style={{ fontSize: 18, marginBottom: 12 }}>{t('nav.news')}</h2>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {news && news.length === 0 && <EmptyState icon="news" title="No news yet" body="Exam board updates, scholarship deadlines and platform announcements." />}
      {news?.map((n) => (
        <Card key={n.id} className="card-tappable" style={{ marginBottom: 12 }}>
          <div className="row between" style={{ alignItems: 'flex-start' }}>
            <div>
              <div className="card-title" style={{ fontSize: 16 }}>{n.title}</div>
              <div className="meta" style={{ marginTop: 6 }}>
                <span className={`badge ${n.isPinned ? 'badge-danger' : 'badge-info'}`}>{n.isPinned ? '📌 pinned' : n.category}</span>
                <span>{new Date(n.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          </div>
          <div style={{ marginTop: 8 }}>
            <Markdown source={n.bodyMarkdown} />
          </div>
        </Card>
      ))}
    </div>
  )
}
