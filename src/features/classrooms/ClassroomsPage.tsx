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
        <div className="page">
          <EmptyState icon="classrooms" title="Teachers only" body="Apply to become a teacher first — verified skuuldents can open classrooms." action={<Link to="/teach" className="btn btn-primary btn-md">{t('teach.title')}</Link>} />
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
      toast('Classroom opened', 'success')
      navigate(`/classrooms/${res.data.id}`)
    }
    return (
      <div className="page">
        <div className="row" style={{ marginBottom: 12 }}>
          <button className="icon-btn" onClick={() => navigate(-1)}><Icon name="back" size={20} /></button>
          <h2 className="page-title" style={{ fontSize: 18 }}>{t('classrooms.create')}</h2>
        </div>
        <form onSubmit={submit} className="stack">
          <Card>
            <Input label={t('classrooms.name')} value={title} onChange={(e) => setTitle(e.target.value)} required />
            <Input label={t('homework.subject')} value={subject} onChange={(e) => setSubject(e.target.value)} required />
            <Textarea label={t('common.description')} value={description} onChange={(e) => setDescription(e.target.value)} rows={3} />
            <Select label={t('onboarding.level')} value={level} onChange={(e) => setLevel(e.target.value as EducationLevel)}>
              {(['JHS', 'SHS', 'UNIVERSITY', 'OTHER'] as EducationLevel[]).map((l) => <option key={l}>{l}</option>)}
            </Select>
            <div className="row" style={{ justifyContent: 'space-between', padding: '8px 0' }}>
              <label className="small">Paid classroom</label>
              <input type="checkbox" checked={isPaid} onChange={(e) => setIsPaid(e.target.checked)} />
            </div>
            {isPaid && <Input label="Price (GH₵)" type="number" value={price} onChange={(e) => setPrice(e.target.value)} />}
          </Card>
          <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('classrooms.create')}</Button>
        </form>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="row between" style={{ marginBottom: 12 }}>
        <h2 className="page-title" style={{ fontSize: 18 }}>{t('nav.classrooms')}</h2>
        {isTeacher && <Link to="/classrooms/new" className="btn btn-primary btn-sm"><Icon name="plus" size={16} /> {t('classrooms.create')}</Link>}
      </div>

      <SegmentedControl
        options={(['JHS', 'SHS', 'UNIVERSITY', 'OTHER'] as EducationLevel[]).map((l) => ({ value: l, label: l }))}
        value={level}
        onChange={setLevel}
      />

      {loading && <div className="spinner-wrap"><span className="spinner" /></div>}
      {data && data.length === 0 && <EmptyState icon="classrooms" title="No classrooms yet" body="Teachers open classrooms for live lessons, notes and tests." />}
      {data?.map((c) => (
        <Link key={c.id} to={`/classrooms/${c.id}`} style={{ textDecoration: 'none' }}>
          <Card className="card-row" style={{ marginBottom: 10 }}>
            <span className="module-icon" style={{ background: 'var(--gold-soft)', color: 'var(--warn)' }}><Icon name="classrooms" size={20} /></span>
            <div className="card-body">
              <div className="card-title">{c.title}</div>
              <div className="card-sub">{c.subject} · {c.educationLevel}</div>
              <div className="meta" style={{ marginTop: 4 }}>
                <span className={`badge ${c.isPaid ? 'badge-gold' : 'badge-success'}`}>{c.isPaid ? `GH₵${c.priceCedis}` : 'Free'}</span>
              </div>
            </div>
          </Card>
        </Link>
      ))}
    </div>
  )
}
