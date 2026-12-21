import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  MessageSquare,
  PlayCircle,
  Radio,
  ShoppingBag,
  Sparkles,
  Calendar,
  Newspaper,
} from 'lucide-react'
import { api } from '../lib/api'
import type { Course, EventItem, LiveSession, NewsPost, QAQuestion, Reel, Test } from '../lib/types'
import { useAuth } from '../context/AuthContext'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatCard,
} from '../components/ui'
import { formatDate, formatGHS, formatRelativeTime, levelLabel } from '../lib/utils'

export function HomePage() {
  const { user } = useAuth()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [courses, setCourses] = useState<Course[]>([])
  const [lives, setLives] = useState<LiveSession[]>([])
  const [tests, setTests] = useState<Test[]>([])
  const [reels, setReels] = useState<Reel[]>([])
  const [questions, setQuestions] = useState<QAQuestion[]>([])
  const [news, setNews] = useState<NewsPost[]>([])
  const [events, setEvents] = useState<EventItem[]>([])

  const load = async () => {
    setLoading(true)
    setError(null)
    const [cRes, lRes, tRes, rRes, qRes, nRes, eRes] = await Promise.all([
      api.list<Course>('courses', { limit: 6 }),
      api.list<LiveSession>('live_sessions', { limit: 6 }),
      api.list<Test>('tests', { limit: 6 }),
      api.list<Reel>('reels', { limit: 6 }),
      api.list<QAQuestion>('qa_questions', { limit: 6 }),
      api.list<NewsPost>('news_posts', { limit: 4 }),
      api.list<EventItem>('events', { limit: 4 }),
    ])
    setLoading(false)
    if (!cRes.ok && !lRes.ok && !tRes.ok) {
      setError(cRes.error ?? lRes.error ?? 'Failed to reach Skuul API')
      return
    }
    setCourses(cRes.data ?? [])
    setLives(lRes.data ?? [])
    setTests(tRes.data ?? [])
    setReels(rRes.data ?? [])
    setQuestions(qRes.data ?? [])
    setNews(nRes.data ?? [])
    setEvents(eRes.data ?? [])
  }

  useEffect(() => {
    load()
  }, [])

  const activeLives = lives.filter((l) => l.status === 'live')

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={user ? levelLabel(user.education_level) : 'Skuul Workspace'}
        title={user ? `Welcome back, ${user.display_name.split(' ')[0]}` : 'Learning dashboard'}
        description="Live overview of courses, classrooms, exams, Q&A, and campus updates from your Skuul database."
        actions={
          <>
            <Link to="/courses">
              <Button size="sm" variant="outline">Browse courses</Button>
            </Link>
            <Link to={user ? '/creator' : '/auth?mode=signup'}>
              <Button size="sm">
                <Sparkles className="w-4 h-4" /> {user ? 'Creator Studio' : 'Join Skuul'}
              </Button>
            </Link>
          </>
        }
      />

      {loading ? (
        <LoadingState label="Loading your workspace…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : (
        <>
          {/* Metrics from real API counts */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Courses available" value={courses.length} icon={BookOpen} tone="brand" />
            <StatCard label="Live sessions" value={activeLives.length} hint={`${lives.length} total scheduled/recorded`} icon={Radio} tone="green" />
            <StatCard label="Exams & tests" value={tests.length} icon={ClipboardCheck} tone="gold" />
            <StatCard label="Reels published" value={reels.length} icon={PlayCircle} tone="brand" />
          </div>

          {/* Active Live Banner */}
          {activeLives.length > 0 && (
            <Card className="bg-brand text-white border-brand">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-white/15 px-2.5 py-0.5 rounded-full">
                    <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
                    Live now
                  </span>
                  <h2 className="text-lg font-bold">{activeLives[0].title}</h2>
                  <p className="text-xs text-white/80">
                    {activeLives[0].viewer_count} watching
                  </p>
                </div>
                <Link to={`/live/${activeLives[0].id}`}>
                  <Button variant="gold" size="sm">
                    Join classroom <ArrowRight className="w-4 h-4" />
                  </Button>
                </Link>
              </div>
            </Card>
          )}

          {/* Quick Actions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: 'Explore Courses', to: '/courses', icon: BookOpen },
              { label: 'Take a Test', to: '/tests', icon: ClipboardCheck },
              { label: 'Ask Q&A', to: '/qa', icon: MessageSquare },
              { label: 'Marketplace', to: '/marketplace', icon: ShoppingBag },
            ].map((qa) => (
              <Link
                key={qa.to}
                to={qa.to}
                className="skuul-card px-4 py-3.5 flex items-center gap-3 hover:border-brand/40 transition-colors"
              >
                <div className="w-9 h-9 rounded-xl bg-brand-soft text-brand flex items-center justify-center shrink-0">
                  <qa.icon className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-ink truncate">{qa.label}</span>
              </Link>
            ))}
          </div>

          <div className="grid lg:grid-cols-3 gap-6">
            {/* Courses Column */}
            <div className="lg:col-span-2 space-y-6">
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-ink">Courses</h2>
                  <Link to="/courses" className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1">
                    View all <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                {courses.length === 0 ? (
                  <EmptyState
                    icon={BookOpen}
                    title="No courses published yet"
                    description="Create the first course for BECE, WASSCE, or university learners."
                    action={
                      <Link to="/courses"><Button size="sm">Open Courses</Button></Link>
                    }
                  />
                ) : (
                  <div className="grid sm:grid-cols-2 gap-4">
                    {courses.map((c) => (
                      <Link key={c.id} to={`/courses/${c.id}`}>
                        <Card hover className="h-full flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <Badge tone="brand">{c.education_level}</Badge>
                            <span className="text-xs font-bold text-gold">
                              {c.price_cedis > 0 ? formatGHS(c.price_cedis) : 'Free'}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-ink line-clamp-2">{c.title}</h3>
                          <p className="text-xs text-muted line-clamp-2 flex-1">{c.description || c.subject}</p>
                          <div className="text-[11px] text-muted pt-1 border-t border-line flex items-center justify-between">
                            <span>{c.subject}</span>
                            <span>{c.credit_hours} cr</span>
                          </div>
                        </Card>
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-ink">Recent Q&A</h2>
                  <Link to="/qa" className="text-xs font-semibold text-brand hover:underline inline-flex items-center gap-1">
                    Open forum <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
                {questions.length === 0 ? (
                  <Card className="text-sm text-muted py-6 text-center">
                    No questions posted yet. <Link to="/qa" className="text-brand font-semibold hover:underline">Ask the first question</Link>.
                  </Card>
                ) : (
                  <div className="space-y-2.5">
                    {questions.slice(0, 4).map((q) => (
                      <Link key={q.id} to="/qa">
                        <Card hover className="p-4 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-ink truncate">{q.title}</p>
                            <p className="text-xs text-muted mt-0.5">{q.subject} · {formatRelativeTime(q.created_at)}</p>
                          </div>
                          <Badge tone={q.status === 'resolved' ? 'green' : 'neutral'}>{q.status}</Badge>
                        </Card>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {/* Right Sidebar: News & Events */}
            <div className="space-y-6">
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-ink inline-flex items-center gap-1.5">
                    <Newspaper className="w-4 h-4 text-brand" /> News
                  </h2>
                  <Link to="/news" className="text-xs font-semibold text-brand hover:underline">All</Link>
                </div>
                {news.length === 0 ? (
                  <Card className="text-xs text-muted py-5 text-center">No news posts yet.</Card>
                ) : (
                  <div className="space-y-2.5">
                    {news.map((n) => (
                      <Link key={n.id} to="/news">
                        <Card hover className="p-4">
                          <p className="text-sm font-semibold text-ink line-clamp-2">{n.title}</p>
                          <p className="text-[11px] text-muted mt-1">{formatRelativeTime(n.created_at)}</p>
                        </Card>
                      </Link>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-bold text-ink inline-flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-gold" /> Events
                  </h2>
                  <Link to="/news" className="text-xs font-semibold text-brand hover:underline">All</Link>
                </div>
                {events.length === 0 ? (
                  <Card className="text-xs text-muted py-5 text-center">No upcoming events.</Card>
                ) : (
                  <div className="space-y-2.5">
                    {events.map((ev) => (
                      <Link key={ev.id} to="/news">
                        <Card hover className="p-4 space-y-1">
                          <Badge tone="gold">{ev.kind}</Badge>
                          <p className="text-sm font-semibold text-ink line-clamp-2">{ev.title}</p>
                          <p className="text-[11px] text-muted">{formatDate(ev.start_date)}</p>
                        </Card>
                      </Link>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
