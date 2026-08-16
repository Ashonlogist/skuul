import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, Icon, ProgressBar, EmptyState, SegmentedControl } from '../../components/ui'
import { api } from '../../lib/useData'
import type { EducationLevel } from '../../lib/types'
import { useState } from 'react'

export function CoursesPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const [level, setLevel] = useState<EducationLevel>(user?.educationLevel ?? 'SHS')
  const { data, loading } = useApiData(() => api.listCourses({ level, onlyOfficial: false }), [level])
  const { data: myCourses } = useApiData(() => api.listMyEnrollments(user?.id ?? ''), [user?.id])

  const levels: EducationLevel[] = ['JHS', 'SHS', 'UNIVERSITY', 'OTHER']

  return (
    <div className="page">
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 className="page-title" style={{ fontSize: 18 }}>{t('nav.courses')}</h2>
        <Link to="/courses/transcript" className="btn btn-secondary btn-sm">{t('courses.transcript')}</Link>
      </div>

      <SegmentedControl
        options={levels.map((l) => ({ value: l, label: l }))}
        value={level}
        onChange={setLevel}
      />

      <div className="section-title">{t('courses.myCourses')}</div>
      {myCourses?.map((m) => <EnrolledCard key={m.classroomId} enrollmentId={m.classroomId} />)}

      <div className="section-title">{level} · {t('common.lessons')}</div>
      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {data && data.length === 0 && (
        <EmptyState icon="courses" title="No courses here yet" body="Courses matched to your level will appear here." />
      )}
      {data?.map((c) => (
        <Link key={c.id} to={`/courses/${c.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: 'var(--green-soft)', color: 'var(--green)' }}><Icon name="book" size={20} /></span>
            <div className="card-body">
              <div className="card-title">{c.title}</div>
              <div className="card-sub">{c.subject} · {c.topic ?? ''}</div>
              <div className="meta" style={{ marginTop: 4 }}>
                {(c.creditHours ?? 0) > 0 && <span>{c.creditHours} {t('courses.creditHours')}</span>}
                {c.isOfficial && <span className="badge badge-success">GES-aligned</span>}
              </div>
            </div>
            <Icon name="chevron" size={18} className="faint" />
          </Card>
        </Link>
      ))}
    </div>
  )
}

function EnrolledCard({ enrollmentId }: { enrollmentId: string }) {
  const { data } = useApiData(() => api.getClassroom(enrollmentId), [enrollmentId])
  if (!data) return null
  return (
    <Link to={`/classrooms/${data.id}`} style={{ textDecoration: 'none' }}>
      <Card className="card-row" style={{ marginBottom: 10 }}>
        <span className="module-icon" style={{ background: 'var(--gold-soft)', color: 'var(--warn)' }}><Icon name="play" size={20} /></span>
        <div className="card-body">
          <div className="card-title">{data.title}</div>
          <div className="card-sub">{data.subject}</div>
        </div>
      </Card>
    </Link>
  )
}
