import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, Icon, Button, Spinner, ProgressBar } from '../../components/ui'
import { api } from '../../lib/useData'
import { Markdown } from '../../lib/markdown'

export function LessonPlayerPage() {
  const { t } = useTranslation()
  const { id = '', lessonId = '' } = useParams()
  const user = useAppStore((s) => s.user)
  const { data: course } = useApiData(() => api.getCourse(id), [id])
  const { data: lessons } = useApiData(() => api.listClassroomLessons(id), [id])
  const [lowData, setLowData] = useState(false)
  const [completed, setCompleted] = useState(false)

  const lesson = lessons?.find((l) => l.id === lessonId)
  const idx = lessons?.findIndex((l) => l.id === lessonId) ?? 0
  const next = lessons?.[idx + 1]
  const prev = lessons?.[idx - 1]

  const videoUrl = useMemo(() => {
    if (!lesson) return ''
    const v = lowData ? (lesson.videoLowUrl ?? lesson.videoUrl) : lesson.videoUrl
    return v ?? ''
  }, [lesson, lowData])

  async function markComplete() {
    if (!user || !lesson) return
    await api.updateLessonProgress(user.id, id, lesson.id, true)
    setCompleted(true)
  }

  if (!lesson) return <Spinner label={t('common.loading')} />

  return (
    <div className="page animate-fade-in">
      <Card style={{ background: 'linear-gradient(150deg, var(--green-700), var(--green))', color: '#fff', border: 'none', marginBottom: 14 }}>
        <div className="row" style={{ alignItems: 'center' }}>
          <Link to={`/courses/${id}`} className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
          <div style={{ marginLeft: 8, flex: 1 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700 }}>{lesson.title}</div>
            <div className="small" style={{ opacity: 0.85 }}>{course?.title}</div>
          </div>
          <button className={`badge ${lowData ? 'badge-info' : 'badge-neutral'}`} onClick={() => setLowData(!lowData)} style={{ border: 'none' }}>
            {lowData ? `📶 ${t('courses.lowData')}` : t('courses.hd')}
          </button>
        </div>
      </Card>

      {lesson.contentType === 'video' && videoUrl ? (
        <Card style={{ padding: 0, overflow: 'hidden', marginBottom: 14 }}>
          <video key={videoUrl} src={videoUrl} controls poster="" style={{ width: '100%', maxHeight: 260, background: '#000', display: 'block' }} preload="metadata" onEnded={markComplete} />
        </Card>
      ) : (
        <Card style={{ marginBottom: 14 }}>
          <Markdown source={lesson.contentMarkdown ?? t('common.comingSoon')} />
        </Card>
      )}

      {lesson.contentMarkdown && lesson.contentType === 'video' && (
        <Card style={{ marginBottom: 14 }}>
          <Markdown source={lesson.contentMarkdown} />
        </Card>
      )}

      <div className="row" style={{ gap: 10 }}>
        {prev && <Link to={`/courses/${id}/lesson/${prev.id}`} className="btn btn-secondary btn-md" style={{ flex: 1 }}><Icon name="back" size={16} /> {t('common.back')}</Link>}
        {next ? (
          <Link to={`/courses/${id}/lesson/${next.id}`} className="btn btn-primary btn-md" style={{ flex: 1 }}>{t('common.next')} <Icon name="chevron" size={16} /></Link>
        ) : (
          <Button variant="success" className="btn-md" style={{ flex: 1 }} onClick={markComplete} disabled={completed}>
            {completed ? t('common.done') : t('courses.completeCourse')}
          </Button>
        )}
      </div>
    </div>
  )
}

export function CourseProgressPill({ percent }: { percent: number }) {
  return (
    <div className="row" style={{ gap: 6 }}>
      <ProgressBar value={percent} />
      <span className="small faint">{Math.round(percent)}%</span>
    </div>
  )
}
