import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Card, EmptyState } from '../../components/ui'
import { api } from '../../lib/useData'

export function NotificationsPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const { data: items, loading, refresh } = useApiData(() => api.listNotifications(user?.id ?? ''), [user?.id])

  async function markAll() {
    if (!user) return
    await Promise.all((items ?? []).filter((n) => !n.read).map((n) => api.markNotificationRead(user.id, n.id)))
    refresh()
  }

  return (
    <div className="page">
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 className="page-title" style={{ fontSize: 18 }}>{t('nav.notifications')}</h2>
        {items?.some((n) => !n.read) && (
          <button className="btn btn-secondary btn-sm" onClick={markAll}>Mark all read</button>
        )}
      </div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {items && items.length === 0 && <EmptyState icon="notifications" title="All caught up" body="Activity on your answers, classrooms and follows will show here." />}
      {items?.map((n) => (
        <Card key={n.id} className="card-row" style={{ marginBottom: 10, opacity: n.read ? 0.7 : 1, background: n.read ? undefined : 'var(--blue-50)' }}>
          <Avatar name="notif" size={36} />
          <div className="card-body">
            <div className="card-title">{n.title}</div>
            {n.body && <div className="card-sub">{n.body}</div>}
            <div className="meta" style={{ marginTop: 4 }}>
              <span>{new Date(n.createdAt).toLocaleString()}</span>
              {!n.read && <span className="badge badge-info">new</span>}
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}
