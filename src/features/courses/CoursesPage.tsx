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
    <div className="page animate-fade-in">
      <div style={{
        background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))',
        color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14,
      }}>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ marginTop: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>
              {t('nav.courses')}
            </h1>
            <p style={{ marginBottom: 6, fontSize: '0.8125rem', color: 'rgba(255,255,255,0.8)' }}>
              {user?.schoolName ?? user?.educationLevel} · {level}
            </p>
          </div>
          <Link to="/courses/transcript" className="btn btn-secondary btn-sm" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', border: 'none' }}>
            {t('courses.transcript')}
          </Link>
        </div>
      </div>

      <div className="stat-grid" style={{ margin: '0 0 14px', padding: 0 }}>
        <div className="stat-tile">
          <div className="num">{myCourses?.length ?? 0}</div>
          <div className="lbl">{t('courses.myCourses')}</div>
        </div>
        <div className="stat-tile">
          <div className="num">{data?.length ?? 0}</div>
          <div className="lbl">{level} {t('common.lessons')}</div>
        </div>
      </div>

      <div style={{ marginBottom: 14 }}>
        <SegmentedControl
          options={levels.map((l) => ({ value: l, label: l }))}
          value={level}
          onChange={setLevel}
        />
      </div>

      {myCourses && myCourses.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <div className="section-title">{t('courses.myCourses')}</div>
          {myCourses.map((m) => <EnrolledCard key={m.classroomId} enrollmentId={m.classroomId} />)}
        </div>
      )}

      <div className="section-title">{level} · {t('common.lessons')}</div>
      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {data && data.length === 0 && (
        <EmptyState icon="courses" title={t('courses.emptyTitle')} body={t('courses.emptyBody')} />
      )}
      <div className="grid-cards-3">
        {data?.map((c) => (
          <Link key={c.id} to={`/courses/${c.id}`} style={{ textDecoration: 'none' }}>
            <Card className="card-tappable">
              <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
                <span className="module-icon" style={{ background: 'var(--green-soft)', color: 'var(--green)', flexShrink: 0 }}><Icon name="book" size={20} /></span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="card-title">{c.title}</div>
                  <div className="card-sub">{c.subject} · {c.topic ?? ''}</div>
                  <div className="meta" style={{ marginTop: 4 }}>
                    {(c.creditHours ?? 0) > 0 && <span>{c.creditHours} {t('courses.creditHours')}</span>}
                    {c.isOfficial && <span className="badge badge-success">{t('courses.gesAligned')}</span>}
                  </div>
                </div>
              </div>
            </Card>
          </Link>
        ))}
      </div>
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
