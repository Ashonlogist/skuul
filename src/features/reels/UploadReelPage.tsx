import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAppStore } from '../../context/store'
import { Button, Card, Input, Select, Textarea, toast } from '../../components/ui'
import { api } from '../../lib/useData'
import { SUBJECTS } from '../../lib/ghana'
import type { EducationLevel } from '../../lib/types'

export function UploadReelPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const navigate = useNavigate()

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [subject, setSubject] = useState('')
  const [level, setLevel] = useState<EducationLevel>(user?.educationLevel ?? 'SHS')
  const [videoUrl, setVideoUrl] = useState('')
  const [busy, setBusy] = useState(false)

  const subjects = SUBJECTS[level] ?? []

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return
    setBusy(true)
    const res = await api.uploadReel(user.id, { title, description, subject, educationLevel: level, videoUrl, moderationStatus: 'pending' })
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? 'Failed', 'error')
    toast('Reel submitted for review', 'success')
    navigate('/reels')
  }

  return (
    <div className="page">
      <h2 className="page-title" style={{ fontSize: 18, marginBottom: 12 }}>{t('reels.upload')}</h2>
      <form onSubmit={submit} className="stack">
        <Card>
          <Input label="Title (max ~60 chars)" value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} required />
          <Textarea label="Description" value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          <Select label={t('homework.subject')} value={subject} onChange={(e) => setSubject(e.target.value)} required>
            <option value="">{t('common.select')}…</option>
            {subjects.map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Select label={t('onboarding.level')} value={level} onChange={(e) => setLevel(e.target.value as EducationLevel)}>
            {(['JHS', 'SHS', 'UNIVERSITY', 'OTHER'] as EducationLevel[]).map((l) => <option key={l}>{l}</option>)}
          </Select>
          <Input label="Video URL (mp4)" placeholder="https://…/clip.mp4" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} required />
          <p className="small muted">Tip: reels should be under 60 seconds. 360p/480p videos keep data costs low for fellow skuuldents.</p>
        </Card>
        <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('reels.upload')}</Button>
      </form>
    </div>
  )
}
