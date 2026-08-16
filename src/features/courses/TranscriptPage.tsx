import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, Icon, Spinner, EmptyState, Button } from '../../components/ui'
import { api } from '../../lib/useData'
import { gpaToClass, formatGpa } from '../../lib/grades'
import { gradeForScore } from '../../lib/grades'
import { useNavigate } from 'react-router-dom'

export function TranscriptPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const navigate = useNavigate()
  const { data, loading, refresh } = useApiData(() => api.computeTranscript(user?.id ?? ''), [user?.id])

  if (loading) return <Spinner label="Building transcript…" />
  if (!data) return (
    <div className="page">
      <EmptyState icon="courses" title="No transcript yet" body="Grades recorded by your school admin or teacher will appear here." action={<Button onClick={() => refresh()}>{t('common.retry')}</Button>} />
    </div>
  )

  const isUni = data.educationLevel === 'UNIVERSITY'

  return (
    <div className="page">
      <div className="row between" style={{ marginBottom: 14 }}>
        <h2 className="page-title" style={{ fontSize: 18 }}>{t('courses.transcript')}</h2>
        <button className="btn btn-secondary btn-sm" onClick={refresh}><Icon name="undo" size={16} /></button>
      </div>

      <Card style={{ background: 'linear-gradient(150deg, var(--blue-900), var(--blue-600))', color: '#fff', border: 'none', marginBottom: 14 }}>
        <div className="row between">
          <div>
            <div className="small" style={{ opacity: 0.8 }}>{isUni ? 'CGPA' : 'Aggregate'}</div>
            <div style={{ fontSize: 30, fontWeight: 800 }}>
              {isUni ? formatGpa(data.cumulativeGpa ?? 0) : (data.cumulativeAggregate ?? '—')}
            </div>
            <div className="small" style={{ opacity: 0.85 }}>
              {isUni ? gpaToClass(data.cumulativeGpa ?? 0) : 'Lower is better (6 best subjects)'}
            </div>
          </div>
          <span className="badge badge-gold">{data.educationLevel}</span>
        </div>
      </Card>

      {data.years.map((y) => (
        <Card key={y.year.id} style={{ marginBottom: 12 }}>
          <div className="row between">
            <div className="card-title">{y.year.name}</div>
            <span className="small faint">{isUni ? formatGpa(y.gpa ?? 0) : `Aggregate ${y.aggregate ?? '—'}`}</span>
          </div>
          {y.terms.map((term) => (
            <div key={term.term.id} style={{ marginTop: 10 }}>
              <div className="meta" style={{ marginBottom: 6 }}>
                <strong>{term.term.name}</strong>
                {term.gpa !== undefined && <span>GPA {formatGpa(term.gpa)}</span>}
                {term.aggregate !== undefined && <span>Aggregate {term.aggregate}</span>}
              </div>
              <table className="markdown" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <tbody>
                  {term.grades.map((g) => (
                    <tr key={g.id}>
                      <td style={{ padding: '6px 4px' }}>{g.courseName}</td>
                      <td style={{ textAlign: 'right', padding: '6px 4px' }}>{g.score}</td>
                      <td style={{ textAlign: 'right', padding: '6px 4px', fontWeight: 800, color: 'var(--blue-800)' }}>
                        {gradeForScore(g.score, data.educationLevel === 'OTHER' ? 'SHS' : data.educationLevel)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </Card>
      ))}

      <Button variant="secondary" full onClick={() => navigate(-1)}>{t('common.back')}</Button>
    </div>
  )
}
