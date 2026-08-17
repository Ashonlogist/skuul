import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useApiData } from '../../lib/useData'
import { useAppStore } from '../../context/store'
import { Card, Icon, Button, Input, Select, Textarea, toast, EmptyState, SegmentedControl } from '../../components/ui'
import { api } from '../../lib/useData'
import type { EducationLevel } from '../../lib/types'

export function ClassroomsPage({ create = false }: { create?: boolean }) {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const navigate = useNavigate()
  const [level, setLevel] = useState<EducationLevel>(user?.educationLevel ?? 'SHS')

  const { data, loading } = useApiData(() => api.listClassrooms({ level }), [level])

  // Teacher create form
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [isPaid, setIsPaid] = useState(false)
  const [price, setPrice] = useState('')
  const [busy, setBusy] = useState(false)

  const isTeacher = (user?.teacherVerificationTier ?? 'none') !== 'none'

  if (create) {
    if (!isTeacher) {
      return (
        <div className="page animate-fade-in">
          <EmptyState icon="classrooms" title={t('classrooms.teachersOnly')} body={t('classrooms.teachersOnlyBody')} action={<Link to="/teach" className="btn btn-primary btn-md">{t('teach.title')}</Link>} />
        </div>
      )
    }
    async function submit(e: React.FormEvent) {
      e.preventDefault()
      if (!user) return
      setBusy(true)
      const res = await api.createClassroom(user.id, {
        title, subject, educationLevel: level, description, isPaid, priceCedis: Number(price) || 0, isPublic: true,
      })
      setBusy(false)
      if (!res.ok || !res.data) return toast(res.error ?? 'Failed', 'error')
      toast(t('classrooms.opened'), 'success')
      navigate(`/classrooms/${res.data.id}`)
    }
    return (
      <div className="page animate-fade-in">
        <div style={{
          background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))',
          color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14,
        }}>
          <div className="row" style={{ alignItems: 'center', gap: 10, marginBottom: 14 }}>
            <button className="icon-btn" style={{ color: '#fff', background: 'rgba(255,255,255,0.15)', border: 'none', borderRadius: 'var(--r-sm)' }} onClick={() => navigate(-1)}><Icon name="back" size={20} /></button>
            <h1 style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>{t('classrooms.create')}</h1>
          </div>
          <p style={{ margin: 0, fontSize: '0.8125rem', color: 'rgba(255,255,255,0.8)' }}>{t('classrooms.createSub')}</p>
        </div>
        <form onSubmit={submit} className="stack" style={{ marginBottom: 14 }}>
          <Card>
            <Input label={t('classrooms.name')} value={title} onChange={(e) => setTitle(e.target.value)} required />
            <Input label={t('homework.subject')} value={subject} onChange={(e) => setSubject(e.target.value)} required />
            <Textarea label={t('common.description')} value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
            <Select label={t('onboarding.level')} value={level} onChange={(e) => setLevel(e.target.value as EducationLevel)}>
              {(['JHS', 'SHS', 'UNIVERSITY', 'OTHER'] as EducationLevel[]).map((l) => <option key={l}>{l}</option>)}
            </Select>
            <div className="row" style={{ justifyContent: 'space-between', padding: '8px 0' }}>
              <label className="small">{t('classrooms.paidLabel')}</label>
              <input type="checkbox" checked={isPaid} onChange={(e) => setIsPaid(e.target.checked)} />
            </div>
            {isPaid && <Input label={t('classrooms.priceLabel')} type="number" value={price} onChange={(e) => setPrice(e.target.value)} />}
          </Card>
          <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('classrooms.create')}</Button>
        </form>
      </div>
    )
  }

  const classrooms = data ?? []
  const freeCount = classrooms.filter((c) => !c.isPaid).length
  const paidCount = classrooms.filter((c) => c.isPaid).length

  return (
    <div className="page animate-fade-in">
      <div style={{
        background: 'linear-gradient(160deg, var(--primary), var(--primary-hover))',
        color: '#fff', borderRadius: 'var(--r-lg)', padding: '20px 18px', marginBottom: 14,
      }}>
        <div className="row between" style={{ alignItems: 'flex-start' }}>
          <div>
            <h1 style={{ marginTop: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)', color: '#fff' }}>{t('nav.classrooms')}</h1>
            <p style={{ marginBottom: 6, fontSize: '0.8125rem', color: 'rgba(255,255,255,0.8)' }}>{classrooms.length} {t('classrooms.available')}</p>
          </div>
          {isTeacher && <Link to="/classrooms/new" className="btn btn-primary btn-sm" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.3)' }}><Icon name="plus" size={16} /> {t('classrooms.create')}</Link>}
        </div>
      </div>

      <div className="stat-grid" style={{ margin: '0 0 14px', padding: 0 }}>
        <div className="stat-tile">
          <div className="num">{classrooms.length}</div>
          <div className="lbl">{t('classrooms.available')}</div>
        </div>
        <div className="stat-tile">
          <div className="num">{freeCount}</div>
          <div className="lbl">{t('classrooms.free')}</div>
        </div>
        <div className="stat-tile">
          <div className="num">{paidCount}</div>
          <div className="lbl">{t('classrooms.paidLabel')}</div>
        </div>
      </div>

      <SegmentedControl
        options={(['JHS', 'SHS', 'UNIVERSITY', 'OTHER'] as EducationLevel[]).map((l) => ({ value: l, label: l }))}
        value={level}
        onChange={setLevel}
      />

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {!loading && classrooms.length === 0 && <EmptyState icon="classrooms" title={t('classrooms.emptyTitle')} body={t('classrooms.emptyBody')} />}
      {classrooms.map((c) => (
        <Link key={c.id} to={`/classrooms/${c.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: 'var(--gold-soft)', color: 'var(--warn)' }}><Icon name="classrooms" size={20} /></span>
            <div className="card-body">
              <div className="card-title">{c.title}</div>
              <div className="card-sub">{c.subject} · {c.educationLevel}</div>
              <div className="meta" style={{ marginTop: 4 }}>
                <span className={`badge ${c.isPaid ? 'badge-gold' : 'badge-success'}`}>{c.isPaid ? `GH₵${c.priceCedis}` : t('classrooms.free')}</span>
              </div>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  )
}
