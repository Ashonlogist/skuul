import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, Icon, Spinner, EmptyState, Button } from '../../components/ui'
import { api } from '../../lib/useData'
import { gpaToClass, formatGpa } from '../../lib/grades'
import { gradeForScore } from '../../lib/grades'
import { useNavigate, Link } from 'react-router-dom'

export function TranscriptPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const navigate = useNavigate()
  const { data, loading, refresh } = useApiData(() => api.computeTranscript(user?.id ?? ''), [user?.id])

  if (loading) return <Spinner label={t('courses.buildingTranscript')} />
  if (!data) return (
    <div className="page animate-fade-in">
      <Card style={{ background: 'linear-gradient(150deg, var(--green-700), var(--green))', color: '#fff', border: 'none', marginBottom: 14 }}>
        <div className="row" style={{ alignItems: 'center', marginBottom: 10 }}>
          <Link to="/courses" className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700, marginLeft: 8 }}>{t('courses.transcript')}</div>
        </div>
      </Card>
      <EmptyState icon="courses" title={t('courses.noTranscriptTitle')} body={t('courses.noTranscriptBody')} action={<Button onClick={() => refresh()}>{t('common.retry')}</Button>} />
    </div>
  )

  const isUni = data.educationLevel === 'UNIVERSITY'

  return (
    <div className="page animate-fade-in">
      <Card style={{ background: 'linear-gradient(150deg, var(--green-700), var(--green))', color: '#fff', border: 'none', marginBottom: 14 }}>
        <div className="row" style={{ alignItems: 'center', marginBottom: 10 }}>
          <Link to="/courses" className="icon-btn" style={{ color: '#fff' }}><Icon name="back" size={20} /></Link>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 700, marginLeft: 8 }}>{t('courses.transcript')}</div>
        </div>
        <div className="row between">
          <div>
            <div className="small" style={{ opacity: 0.8 }}>{isUni ? t('courses.cgpa') : t('courses.aggregate')}</div>
            <div style={{ fontSize: 30, fontWeight: 800 }}>
              {isUni ? formatGpa(data.cumulativeGpa ?? 0) : (data.cumulativeAggregate ?? '—')}
            </div>
            <div className="small" style={{ opacity: 0.85 }}>
              {isUni ? gpaToClass(data.cumulativeGpa ?? 0) : t('courses.aggregateHint')}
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
                {term.gpa !== undefined && <span>{t('courses.gpa')} {formatGpa(term.gpa)}</span>}
                {term.aggregate !== undefined && <span>{t('courses.aggregate')} {term.aggregate}</span>}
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
