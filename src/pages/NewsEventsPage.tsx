import { useState } from 'react'
import { Calendar, Newspaper, Plus } from 'lucide-react'
import { api } from '../lib/api'
import type { EventItem, NewsPost } from '../lib/types'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { useApiList } from '../hooks/useApiList'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Label,
  LoadingState,
  MarkdownView,
  Modal,
  PageHeader,
  Select,
  Tabs,
  Textarea,
} from '../components/ui'
import { formatDate, nowIso } from '../lib/utils'

export function NewsEventsPage() {
  const { user } = useAuth()
  const { success, error: showError } = useToast()
  const [tab, setTab] = useState<'news' | 'events'>('news')
  const [newsModal, setNewsModal] = useState(false)
  const [eventModal, setEventModal] = useState(false)
  const [busy, setBusy] = useState(false)
  const [newsForm, setNewsForm] = useState({ title: '', body_markdown: '' })
  const [eventForm, setEventForm] = useState({ title: '', description: '', kind: 'webinar', start_date: '', end_date: '' })

  const news = useApiList<NewsPost>('news_posts', { limit: 100 })
  const events = useApiList<EventItem>('events', { limit: 100 })

  const handleNews = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to publish news.')
    setBusy(true)
    const res = await api.create<NewsPost>('news_posts', {
      creator_id: user.id,
      title: newsForm.title.trim(),
      body_markdown: newsForm.body_markdown.trim(),
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Could not publish news.')
    success('News post published')
    setNewsModal(false)
    setNewsForm({ title: '', body_markdown: '' })
    news.refresh()
  }

  const handleEvent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return showError('Sign in to create an event.')
    setBusy(true)
    const res = await api.create<EventItem>('events', {
      creator_id: user.id,
      title: eventForm.title.trim(),
      description: eventForm.description.trim() || null,
      kind: eventForm.kind,
      school_id: user.school_id ?? null,
      start_date: eventForm.start_date || nowIso(),
      end_date: eventForm.end_date || nowIso(),
    })
    setBusy(false)
    if (!res.ok) return showError(res.error ?? 'Could not create event.')
    success('Event created')
    setEventModal(false)
    setEventForm({ title: '', description: '', kind: 'webinar', start_date: '', end_date: '' })
    events.refresh()
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Campus"
        title="News & Events"
        description="Announcements, exam notices, webinars, and student meetups."
        actions={
          <Button onClick={() => (tab === 'news' ? setNewsModal(true) : setEventModal(true))}>
            <Plus className="w-4 h-4" /> {tab === 'news' ? 'Post news' : 'Add event'}
          </Button>
        }
      />

      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { id: 'news', label: 'News', count: news.data.length },
          { id: 'events', label: 'Events', count: events.data.length },
        ]}
      />

      {news.loading || events.loading ? (
        <LoadingState />
      ) : news.error || events.error ? (
        <ErrorState message={(news.error || events.error)!} onRetry={() => { news.refresh(); events.refresh() }} />
      ) : tab === 'news' ? (
        news.data.length === 0 ? (
          <EmptyState icon={Newspaper} title="No news posts yet" description="Publish platform or campus updates here." action={<Button onClick={() => setNewsModal(true)}>Post news</Button>} />
        ) : (
          <div className="space-y-4">
            {news.data.map((n) => (
              <Card key={n.id} className="space-y-2">
                <p className="text-xs text-muted">{formatDate(n.created_at)}</p>
                <h3 className="text-lg font-bold text-ink">{n.title}</h3>
                <MarkdownView text={n.body_markdown} />
              </Card>
            ))}
          </div>
        )
      ) : events.data.length === 0 ? (
        <EmptyState icon={Calendar} title="No events scheduled" description="Create a study webinar, mock exam, or school meetup." action={<Button onClick={() => setEventModal(true)}>Add event</Button>} />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {events.data.map((ev) => (
            <Card key={ev.id} className="space-y-2">
              <Badge tone="gold">{ev.kind}</Badge>
              <h3 className="text-base font-bold text-ink">{ev.title}</h3>
              {ev.description && <p className="text-xs text-muted">{ev.description}</p>}
              <p className="text-xs font-medium text-brand pt-2 border-t border-line">
                {formatDate(ev.start_date)} – {formatDate(ev.end_date)}
              </p>
            </Card>
          ))}
        </div>
      )}

      <Modal open={newsModal} onClose={() => setNewsModal(false)} title="Post news">
        <form onSubmit={handleNews} className="space-y-4">
          <div>
            <Label>Headline</Label>
            <Input value={newsForm.title} onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })} required />
          </div>
          <div>
            <Label>Body (markdown)</Label>
            <Textarea rows={4} value={newsForm.body_markdown} onChange={(e) => setNewsForm({ ...newsForm, body_markdown: e.target.value })} required />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setNewsModal(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Publish</Button>
          </div>
        </form>
      </Modal>

      <Modal open={eventModal} onClose={() => setEventModal(false)} title="Create event">
        <form onSubmit={handleEvent} className="space-y-3">
          <div>
            <Label>Title</Label>
            <Input value={eventForm.title} onChange={(e) => setEventForm({ ...eventForm, title: e.target.value })} required />
          </div>
          <div>
            <Label>Type</Label>
            <Select value={eventForm.kind} onChange={(e) => setEventForm({ ...eventForm, kind: e.target.value })}>
              <option value="webinar">Webinar</option>
              <option value="competition">Competition</option>
              <option value="exam">Exam</option>
              <option value="meetup">Meetup</option>
              <option value="other">Other</option>
            </Select>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea rows={3} value={eventForm.description} onChange={(e) => setEventForm({ ...eventForm, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Start date</Label>
              <Input type="date" value={eventForm.start_date} onChange={(e) => setEventForm({ ...eventForm, start_date: e.target.value })} required />
            </div>
            <div>
              <Label>End date</Label>
              <Input type="date" value={eventForm.end_date} onChange={(e) => setEventForm({ ...eventForm, end_date: e.target.value })} required />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEventModal(false)}>Cancel</Button>
            <Button type="submit" loading={busy}>Save event</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
