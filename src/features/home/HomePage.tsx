import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData, useUserMap } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Icon, type IconName, Card, ProgressBar, Avatar } from '../../components/ui'
import { api } from '../../lib/useData'
import type { EducationLevel } from '../../lib/types'

const MODULES: { titleKey: string; icon: IconName; to: string; needs?: 'teacher' | 'guardian' }[] = [
  { titleKey: 'nav.courses', icon: 'courses', to: '/courses' },
  { titleKey: 'nav.homework', icon: 'homework', to: '/homework' },
  { titleKey: 'nav.classrooms', icon: 'classrooms', to: '/classrooms' },
  { titleKey: 'nav.reels', icon: 'reels', to: '/reels' },
  { titleKey: 'nav.posts', icon: 'posts', to: '/posts' },
  { titleKey: 'nav.research', icon: 'research', to: '/research' },
  { titleKey: 'nav.tests', icon: 'tests', to: '/tests' },
  { titleKey: 'nav.marketplace', icon: 'marketplace', to: '/marketplace' },
  { titleKey: 'nav.schools', icon: 'schools', to: '/schools' },
  { titleKey: 'nav.clubs', icon: 'clubs', to: '/clubs' },
  { titleKey: 'nav.competitions', icon: 'competitions', to: '/competitions' },
  { titleKey: 'nav.news', icon: 'news', to: '/news' },
  { titleKey: 'nav.events', icon: 'events', to: '/events' },
  { titleKey: 'nav.profile', icon: 'profile', to: '/profile' },
]

export function HomePage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const { data: courses } = useApiData(() => api.listCourses({}), [])
  const { data: events } = useApiData(() => api.listEvents({}), [])
  const { data: news } = useApiData(() => api.listNews(), [])
  const { data: feed } = useApiData(() => api.getFeed(user?.id ?? '', { limit: 6 }), [user?.id])
  const { data: leaderboard } = useApiData(() => api.listLeaderboards('individual', 'overall'), [])
  const { data: enrollments } = useApiData(() => api.listMyEnrollments(user?.id ?? ''), [user?.id])
  const userMap = useUserMap()

  if (!user) return null

  const level: EducationLevel = user.educationLevel
  const modules = MODULES.filter((m) => !(m.needs === 'teacher' && user.teacherVerificationTier === 'none'))

  return (
    <div className="page" style={{ paddingTop: 10 }}>
      {/* Greeting hero */}
      <div style={{
        background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))',
        color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14,
      }}>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ marginTop: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>
              {t('home.greeting')}, {user.displayName.split(' ')[0]}
            </h1>
            <p style={{ marginBottom: 6, fontSize: '0.8125rem', color: 'rgba(255,255,255,0.8)' }}>{user.schoolName ?? user.educationLevel} · {user.program ?? ''}</p>
            {user.teacherVerificationTier !== 'none' ? (
              <span className="badge badge-gold">Teacher</span>
            ) : (
              <Link to="/teach" className="badge badge-warn" style={{ textDecoration: 'none' }}>{t('teach.title')}</Link>
            )}
          </div>
          <Link to="/profile"><Avatar name={user.displayName} url={user.avatarUrl} size={46} /></Link>
        </div>
      </div>

      {/* Stats */}
      <div className="stat-grid" style={{ margin: '0 0 14px', padding: 0 }}>
        <div className="stat-tile">
          <div className="num">{(enrollments?.length ?? 0)}</div>
          <div className="lbl">{t('courses.myCourses')}</div>
        </div>
        <div className="stat-tile">
          <div className="num">{courses?.filter((c) => c.educationLevel === level).length ?? 0}</div>
          <div className="lbl">{level} {t('common.lessons')}</div>
        </div>
      </div>

      {/* Desktop: two-column layout for modules + sidebar content */}
      <div style={{ display: 'grid', gap: 20, gridTemplateColumns: '1fr' }} className="home-grid">
        <div>
          {/* Modules */}
          <div className="section-title">{t('home.modules')}</div>
          <div className="grid-modules">
            {modules.map((m) => (
              <Link key={m.to} to={m.to} className="module-tile">
                <span className="module-icon"><Icon name={m.icon} size={22} /></span>
                {t(m.titleKey)}
              </Link>
            ))}
          </div>

          {/* Continue learning */}
          {courses && courses.length > 0 && (
            <>
              <div className="section-title">{t('courses.continueLearning')}</div>
              {courses.slice(0, 3).map((c) => <ContinueCard key={c.id} courseId={c.id} />)}
            </>
          )}

          {/* Feed */}
          {feed && feed.length > 0 && (
            <>
              <div className="section-title">{t('reels.forYou')}</div>
              <Link to="/reels" style={{ textDecoration: 'none' }}>
                <Card className="card-row" style={{ overflow: 'hidden', padding: 0 }}>
                  <div style={{ width: 96, height: 132, background: 'linear-gradient(135deg, var(--primary), var(--accent))', display: 'grid', placeItems: 'center', color: '#fff', flexShrink: 0 }}>
                    <Icon name="reels" size={30} />
                  </div>
                  <div className="card-body" style={{ padding: 12 }}>
                    <div className="card-title">{feed[0].title}</div>
                    <div className="card-sub">{feed[0].subject} · {t('reels.by')} {userMap.get(feed[0].userId)?.displayName ?? 'Creator'}</div>
                    <div className="meta" style={{ marginTop: 6 }}><span className="badge badge-gold">{t('common.seeAll')}</span></div>
                  </div>
                </Card>
              </Link>
            </>
          )}
        </div>

        {/* Sidebar content — events, leaderboard, news */}
        <div className="home-sidebar">
          {events && events.length > 0 && (
            <>
              <div className="section-title">{t('nav.events')}</div>
              <Card style={{ marginBottom: 12 }}>
                {events.slice(0, 3).map((e) => (
                  <div key={e.id} className="row" style={{ padding: '8px 0', gap: 10 }}>
                    <span className="module-icon" style={{ background: 'var(--gold-soft)', color: 'var(--warn)', width: 36, height: 36, borderRadius: 'var(--r-sm)' }}><Icon name="calendar" size={18} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="card-title" style={{ fontSize: '0.875rem' }}>{e.title}</div>
                      <div className="card-sub">{new Date(e.startsAt).toLocaleDateString()} · {e.kind}</div>
                    </div>
                  </div>
                ))}
              </Card>
            </>
          )}

          {leaderboard && leaderboard.length > 0 && (
            <>
              <div className="section-title">{t('competitions.leaderboard')}</div>
              <Card style={{ marginBottom: 12 }}>
                {leaderboard.slice(0, 3).map((r, i) => (
                  <div key={r.id} className="row between" style={{ padding: '8px 0' }}>
                    <div className="row">
                      <span className={`badge ${i === 0 ? 'badge-gold' : 'badge-neutral'}`}>#{i + 1}</span>
                      <span className="small">{r.userId ? (userMap.get(r.userId)?.displayName ?? r.userId.slice(0, 8)) : 'Unknown'}</span>
                    </div>
                    <strong className="small">{r.score}</strong>
                  </div>
                ))}
                <Link to="/leaderboards" className="btn btn-secondary btn-sm btn-full" style={{ marginTop: 8 }}>{t('common.seeAll')}</Link>
              </Card>
            </>
          )}

          {news && news.length > 0 && (
            <>
              <div className="section-title">{t('nav.news')}</div>
              <Card>
                {news.slice(0, 3).map((n) => (
                  <div key={n.id} className="row" style={{ padding: '8px 0', gap: 10 }}>
                    <span className="module-icon" style={{ background: 'var(--blue-100)', color: 'var(--blue-800)', width: 36, height: 36, borderRadius: 'var(--r-sm)' }}><Icon name="news" size={18} /></span>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div className="card-title" style={{ fontSize: '0.875rem' }}>{n.title}</div>
                      <div className="card-sub">{n.category}</div>
                    </div>
                  </div>
                ))}
              </Card>
            </>
          )}
        </div>
      </div>

      {/* Desktop two-column override */}
      <style>{`
        @media (min-width: 900px) {
          .home-grid { grid-template-columns: 1fr 320px; align-items: start; }
          .home-sidebar { position: sticky; top: 84px; }
        }
      `}</style>
    </div>
  )
}

function ContinueCard({ courseId }: { courseId: string }) {
  const user = useAppStore((s) => s.user)
  const { data: course } = useApiData(() => api.getCourse(courseId), [courseId])
  const { data: progress } = useApiData(() => api.getCourseProgress(user?.id ?? '', courseId), [user?.id, courseId])
  if (!course) return null
  const pct = progress?.percentComplete ?? 0
  return (
    <Link to={`/courses/${course.id}`} style={{ textDecoration: 'none' }}>
      <Card className="card-row" style={{ marginBottom: 10 }}>
        <span className="module-icon" style={{ background: 'var(--green-soft)', color: 'var(--green)' }}><Icon name="play" size={20} /></span>
        <div className="card-body">
          <div className="card-title">{course.title}</div>
          <ProgressBar value={pct} tone={pct === 100 ? 'success' : 'primary'} />
          <div className="meta" style={{ marginTop: 4 }}>{Math.round(pct)}%</div>
        </div>
      </Card>
    </Link>
  )
}
