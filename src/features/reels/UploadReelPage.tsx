import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAppStore } from '../../context/store'
import { Button, Card, Input, Select, Textarea, toast, Icon, Spinner } from '../../components/ui'
import { api } from '../../lib/useData'
import { sb } from '../../lib/providers/supabase'
import { SUBJECTS } from '../../lib/ghana'
import type { EducationLevel } from '../../lib/types'

export function UploadReelPage() {
  const { t } = useTranslation()
  const user = useAppStore((s) => s.user)
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [subject, setSubject] = useState('')
  const [level, setLevel] = useState<EducationLevel>(user?.educationLevel ?? 'SHS')
  const [videoUrl, setVideoUrl] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [busy, setBusy] = useState(false)

  const subjects = SUBJECTS[level] ?? []

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    if (!f.type.startsWith('video/')) {
      toast('Please select a video file', 'error')
      return
    }
    if (f.size > 50 * 1024 * 1024) {
      toast('Video must be under 50MB', 'error')
      return
    }
    setFile(f)
    setVideoUrl('')
    const url = URL.createObjectURL(f)
    setPreview(url)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!user) return

    let finalUrl = videoUrl

    // Upload file to Supabase Storage if a file was selected
    if (file) {
      setUploading(true)
      setUploadProgress(0)
      const ext = file.name.split('.').pop() ?? 'mp4'
      const path = `${user.id}/${Date.now()}.${ext}`

      const { error } = await sb().storage.from('reel-videos').upload(path, file, {
        contentType: file.type,
        upsert: false,
      })

      if (error) {
        setUploading(false)
        toast('Upload failed: ' + error.message, 'error')
        return
      }

      const { data: urlData } = sb().storage.from('reel-videos').getPublicUrl(path)
      finalUrl = urlData.publicUrl
      setUploading(false)
    }

    if (!finalUrl) {
      toast('Please select a video file or enter a URL', 'error')
      return
    }

    setBusy(true)
    const res = await api.uploadReel(user.id, {
      title,
      description,
      subject,
      educationLevel: level,
      videoUrl: finalUrl,
      moderationStatus: 'pending',
    })
    setBusy(false)

    if (!res.ok || !res.data) {
      toast(res.error ?? 'Failed', 'error')
      return
    }

    toast('Reel submitted for review', 'success')
    navigate('/reels')
  }

  return (
    <div className="page animate-fade-in">
      <div style={{ background: 'linear-gradient(135deg, var(--red-600), var(--danger))', borderRadius: 14, padding: '20px 16px', marginBottom: 16, color: '#fff' }}>
        <div className="row" style={{ gap: 8 }}>
          <button className="icon-btn" style={{ color: '#fff' }} onClick={() => navigate(-1)}><Icon name="back" size={20} /></button>
          <h2 className="page-title" style={{ margin: 0, fontSize: '1.25rem', fontFamily: 'var(--font-display)' }}>{t('reels.upload')}</h2>
        </div>
      </div>
      <form onSubmit={submit} className="stack">
        <Card>
          {/* Video upload area */}
          <div
            onClick={() => !file && fileInputRef.current?.click()}
            style={{
              border: '2px dashed var(--border)',
              borderRadius: 'var(--r-lg)',
              padding: 32,
              textAlign: 'center',
              cursor: file ? 'default' : 'pointer',
              background: 'var(--surface-2)',
              transition: 'border-color var(--duration-fast) var(--ease)',
              position: 'relative',
            }}
            onDragOver={(e) => { e.preventDefault(); e.currentTarget.style.borderColor = 'var(--primary)' }}
            onDragLeave={(e) => { e.currentTarget.style.borderColor = 'var(--border)' }}
            onDrop={(e) => {
              e.preventDefault()
              e.currentTarget.style.borderColor = 'var(--border)'
              const f = e.dataTransfer.files[0]
              if (f && f.type.startsWith('video/')) {
                const dt = new DataTransfer()
                dt.items.add(f)
                if (fileInputRef.current) {
                  fileInputRef.current.files = dt.files
                  fileInputRef.current.dispatchEvent(new Event('change', { bubbles: true }))
                }
              }
            }}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
            {file ? (
              <div>
                {preview && (
                  <video
                    src={preview}
                    style={{ width: '100%', maxHeight: 200, borderRadius: 'var(--r)', marginBottom: 12, background: '#000' }}
                    controls
                    playsInline
                  />
                )}
                <p style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text)', margin: '0 0 4px' }}>{file.name}</p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-3)', margin: 0 }}>
                  {(file.size / (1024 * 1024)).toFixed(1)} MB
                </p>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setFile(null); setPreview(null) }}
                  style={{
                    marginTop: 10, background: 'var(--danger-light)', color: 'var(--danger)',
                    border: 'none', borderRadius: 'var(--r)', padding: '6px 14px',
                    fontSize: '0.8125rem', fontWeight: 600, cursor: 'pointer',
                  }}
                >Remove</button>
              </div>
            ) : (
              <div>
                <div style={{
                  width: 56, height: 56, borderRadius: '50%', margin: '0 auto 12px',
                  background: 'var(--primary-light)', display: 'grid', placeItems: 'center',
                }}>
                  <Icon name="reels" size={28} />
                </div>
                <p style={{ fontSize: '0.9375rem', fontWeight: 600, color: 'var(--text)', margin: '0 0 4px' }}>
                  Tap to select a video
                </p>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-3)', margin: 0 }}>
                  MP4, WebM — Max 50MB
                </p>
              </div>
            )}
          </div>

          {/* Or enter URL */}
          <div style={{ margin: '12px 0' }}>
            <p style={{ fontSize: '0.75rem', color: 'var(--text-3)', margin: '0 0 6px' }}>
              Or paste a video URL (YouTube, TikTok, Instagram, Facebook, Vimeo supported):
            </p>
            <Input
              placeholder="YouTube, TikTok, Instagram, Vimeo, or direct .mp4 link"
              value={videoUrl}
              onChange={(e) => { setVideoUrl(e.target.value); if (e.target.value) { setFile(null); setPreview(null) } }}
              disabled={!!file}
            />
          </div>

          {uploading && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0' }}>
              <Spinner />
              <span style={{ fontSize: '0.8125rem', color: 'var(--text-2)' }}>Uploading…</span>
            </div>
          )}

          <Input label={t('reels.titleLabel')} value={title} maxLength={60} onChange={(e) => setTitle(e.target.value)} required />
          <Textarea label={t('reels.descriptionLabel')} value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          <Select label={t('homework.subject')} value={subject} onChange={(e) => setSubject(e.target.value)} required>
            <option value="">{t('common.select')}…</option>
            {subjects.map((s) => <option key={s}>{s}</option>)}
          </Select>
          <Select label={t('onboarding.level')} value={level} onChange={(e) => setLevel(e.target.value as EducationLevel)}>
            {(['JHS', 'SHS', 'UNIVERSITY', 'OTHER'] as EducationLevel[]).map((l) => <option key={l}>{l}</option>)}
          </Select>
        </Card>
        <Button type="submit" full size="lg" disabled={busy || uploading}>
          {busy ? t('common.loading') : uploading ? 'Uploading…' : t('reels.upload')}
        </Button>
      </form>
    </div>
  )
}
