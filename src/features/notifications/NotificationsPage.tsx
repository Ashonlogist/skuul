import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Avatar, Card, EmptyState, Icon } from '../../components/ui'
import { api } from '../../lib/useData'

export function NotificationsPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const { data: items, loading, refresh } = useApiData(() => api.listNotifications(user?.id ?? ''), [user?.id])

  const unreadCount = items?.filter((n) => !n.read).length ?? 0

  async function markAll() {
    if (!user) return
    await Promise.all((items ?? []).filter((n) => !n.read).map((n) => api.markNotificationRead(user.id, n.id)))
    refresh()
  }

  async function handleClick(id: string) {
    if (!user) return
    const n = items?.find((x) => x.id === id)
    if (n && !n.read) {
      await api.markNotificationRead(user.id, id)
      refresh()
    }
  }

  return (
    <div className="page animate-fade-in">
      <div style={{
        background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))',
        color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14,
      }}>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ marginTop: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>
              {t('nav.notifications')}
            </h1>
            <p style={{ marginBottom: 0, fontSize: '0.8125rem', color: 'rgba(255,255,255,0.8)' }}>
              {t('notifications.emptyTitle')}
            </p>
            {items?.some((n) => !n.read) && (
              <button className="btn btn-secondary btn-sm" onClick={markAll} style={{ marginTop: 8 }}>
                {t('notifications.markAllRead')}
              </button>
            )}
          </div>
          <span className="module-icon" style={{ background: 'var(--blue-100)', color: 'var(--blue-800)' }}>
            <Icon name="notifications" size={20} />
          </span>
        </div>
      </div>

      <div className="stat-grid" style={{ margin: '0 0 14px', padding: 0 }}>
        <div className="stat-tile">
          <div className="num">{items?.length ?? 0}</div>
          <div className="lbl">{t('nav.notifications')}</div>
        </div>
        <div className="stat-tile">
          <div className="num">{unreadCount}</div>
          <div className="lbl">{t('notifications.newBadge')}</div>
        </div>
      </div>

      <div className="section-title">{t('nav.notifications')}</div>

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {items && items.length === 0 && (
        <EmptyState
          icon="notifications"
          title={t('notifications.emptyTitle')}
          body={t('notifications.emptyBody')}
        />
      )}
      {items?.map((n) => (
        <Card
          key={n.id}
          className="card-row"
          style={{ marginBottom: 10, opacity: n.read ? 0.7 : 1, background: n.read ? undefined : 'var(--blue-50)', cursor: 'pointer' }}
          onClick={() => handleClick(n.id)}
        >
          <span className="module-icon" style={{ background: 'var(--blue-100)', color: 'var(--blue-800)' }}>
            <Icon name="notifications" size={20} />
          </span>
          <div className="card-body">
            <div className="card-title">{n.title}</div>
            {n.body && <div className="card-sub">{n.body}</div>}
            <div className="meta" style={{ marginTop: 4 }}>
              <span>{new Date(n.createdAt).toLocaleString()}</span>
              {!n.read && <span className="badge badge-info">{t('notifications.newBadge')}</span>}
            </div>
          </div>
        </Card>
      ))}
    </div>
  )
}
