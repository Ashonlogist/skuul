import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, Icon, Button, ProgressBar, Spinner } from '../../components/ui'
import { api } from '../../lib/useData'
import { Markdown } from '../../lib/markdown'

export function CourseDetailPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const user = useAppStore((s) => s.user)
  const { data: course, loading } = useApiData(() => api.getCourse(id), [id])
  const { data: lessons, refresh } = useApiData(() => api.listClassroomLessons(id), [id])
  const { data: progress } = useApiData(() => api.getCourseProgress(user?.id ?? '', id), [user?.id, id])

  if (loading) return <Spinner label={t('common.loading')} />
  if (!course) return <Card className="page">{t('common.notFound')}</Card>

  return (
    <div className="page animate-fade-in">
      <Card style={{ background: 'linear-gradient(150deg, var(--green-700), var(--green))', color: '#fff', border: 'none', marginBottom: 14 }}>
        <div className="row" style={{ alignItems: 'center', marginBottom: 10 }}>
          <Link to="/courses" className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700, marginLeft: 8 }}>{course.title}</div>
        </div>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <p style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13, margin: 0 }}>
              {course.subject} · {course.educationLevel}{course.isOfficial && ` · ${t('courses.gesAligned')}`}
            </p>
          </div>
          <span className="badge badge-gold">{(course.creditHours ?? 0) > 0 ? `${course.creditHours} ${t('courses.creditHours')}` : t('common.free')}</span>
        </div>
        <p style={{ color: 'rgba(255,255,255,0.9)', fontSize: 14, marginTop: 10 }}>{course.description}</p>
      </Card>

      <div className="row between" style={{ marginBottom: 8 }}>
        <div className="section-title" style={{ margin: 0 }}>{t('courses.lessons')}</div>
        <ProgressBar value={progress?.percentComplete ?? 0} />
      </div>

      {lessons?.map((l, i) => (
        <Link key={l.id} to={`/courses/${course.id}/lesson/${l.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: i === 0 ? 'var(--gold-soft)' : 'var(--blue-100)', color: i === 0 ? 'var(--warn)' : 'var(--blue-800)' }}>
              <Icon name={l.contentType === 'video' ? 'video' : 'text'} size={18} />
            </span>
            <div className="card-body">
              <div className="card-title">{l.title}</div>
              <div className="card-sub">{l.contentType === 'video' ? `${l.durationSec ?? 0}s video` : l.contentMarkdown ? t('courses.notes') : ''}</div>
            </div>
            <Icon name="play" size={18} className="faint" />
          </Card>
        </Link>
      ))}

      {course.description && course.description.length > 40 && (
        <>
          <div className="section-title">{t('common.about')}</div>
          <Card><Markdown source={course.description} /></Card>
        </>
      )}

      <Button variant="secondary" full size="md" onClick={() => refresh()} style={{ marginTop: 12 }}>{t('common.retry')}</Button>
    </div>
  )
}
