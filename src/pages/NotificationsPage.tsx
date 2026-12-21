import { Bell, CheckCheck } from 'lucide-react'
import { api } from '../lib/api'
import type { Notification } from '../lib/types'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useApiList } from '../hooks/useApiList'
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState, PageHeader } from '../components/ui'
import { formatRelativeTime } from '../lib/utils'

export function NotificationsPage() {
  const { user, refreshUnread } = useAuth()
  const { success, error: showError } = useToast()
  const list = useApiList<Notification>('notifications', user ? { userId: user.id, limit: 100 } : undefined, Boolean(user))

  const markRead = async (n: Notification) => {
    const res = await api.update('notifications', n.id, { read: 1 })
    if (!res.ok) return showError(res.error ?? 'Failed to update.')
    list.setData((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: 1 } : x)))
    refreshUnread()
  }

  const markAllRead = async () => {
    const unread = list.data.filter((n) => !Number(n.read))
    await Promise.all(unread.map((n) => api.update('notifications', n.id, { read: 1 })))
    list.setData((prev) => prev.map((x) => ({ ...x, read: 1 })))
    refreshUnread()
    success('All notifications marked read')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inbox"
        title="Notifications"
        description="Alerts for classes, answers, payouts, and announcements."
        actions={
          list.data.some((n) => !Number(n.read)) ? (
            <Button variant="outline" size="sm" onClick={markAllRead}>
              <CheckCheck className="w-4 h-4" /> Mark all read
            </Button>
          ) : undefined
        }
      />

      {!user ? (
        <EmptyState icon={Bell} title="Sign in to view notifications" description="Your personal notifications appear here once signed in." />
      ) : list.loading ? (
        <LoadingState />
      ) : list.error ? (
        <ErrorState message={list.error} onRetry={list.refresh} />
      ) : list.data.length === 0 ? (
        <EmptyState icon={Bell} title="All caught up" description="You have no notifications yet." />
      ) : (
        <div className="space-y-2.5">
          {list.data.map((n) => (
            <Card key={n.id} className={Number(n.read) ? 'opacity-75' : 'border-brand/40'}>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge tone={Number(n.read) ? 'neutral' : 'gold'}>{n.kind}</Badge>
                    <span className="text-[11px] text-muted">{formatRelativeTime(n.created_at)}</span>
                  </div>
                  <h3 className="text-sm font-bold text-ink">{n.title}</h3>
                  <p className="text-xs text-muted">{n.body}</p>
                </div>
                {!Number(n.read) && (
                  <Button size="xs" variant="outline" onClick={() => markRead(n)}>Mark read</Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
