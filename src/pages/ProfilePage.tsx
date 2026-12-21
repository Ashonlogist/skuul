import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { LogOut, Server, Sparkles } from 'lucide-react'
import { api, API_BASE } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  PageHeader,
  Textarea,
} from '../components/ui'
import { levelLabel } from '../lib/utils'

export function ProfilePage() {
  const { user, updateCurrentUser, logout, isDark, toggleTheme, dataSaver, toggleDataSaver } = useAuth()
  const { success, error: showError } = useToast()
  const navigate = useNavigate()

  const [displayName, setDisplayName] = useState(user?.display_name ?? '')
  const [bio, setBio] = useState(user?.bio ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
  const [saving, setSaving] = useState(false)
  const [teacherStmt, setTeacherStmt] = useState('')

  if (!user) {
    return (
      <EmptyState
        icon={Sparkles}
        title="Not signed in"
        description="Sign in to view and manage your Skuul profile."
        action={<Link to="/auth"><Button>Sign in</Button></Link>}
      />
    )
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    const res = await api.update('users', user.id, {
      display_name: displayName.trim(),
      bio: bio.trim() || null,
      phone: phone.trim() || null,
    })
    setSaving(false)
    if (!res.ok || !res.data) return showError(res.error ?? 'Could not save profile.')
    updateCurrentUser(res.data)
    success('Profile updated!')
  }

  const handleTeacherApply = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!teacherStmt.trim()) return
    const res = await api.submitTeacherVerification(user.id, {
      statement: teacherStmt.trim(),
      schoolId: user.school_id ?? null,
    })
    if (!res.ok || !res.data) return showError(res.error ?? 'Verification request failed.')
    updateCurrentUser(res.data)
    setTeacherStmt('')
    success('Teacher verification submitted!')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Account"
        title="Profile & Settings"
        description="Manage your account details, verification tier, and display preferences."
        actions={
          <Button variant="outline" size="sm" onClick={async () => { await logout(); navigate('/auth') }}>
            <LogOut className="w-4 h-4" /> Sign out
          </Button>
        }
      />

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="space-y-4 h-fit">
          <div className="flex items-center gap-3.5">
            <Avatar name={user.display_name} src={user.avatar_url} size="lg" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-ink truncate">{user.display_name}</h2>
              <p className="text-xs text-muted truncate">{user.email}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone="brand">{user.role}</Badge>
            <Badge tone="gold">{levelLabel(user.education_level)}</Badge>
            {user.teacher_verification_tier && user.teacher_verification_tier !== 'none' && (
              <Badge tone="green">Verified: {user.teacher_verification_tier}</Badge>
            )}
          </div>
          {user.school_name && <p className="text-xs text-muted">School: <strong className="text-ink">{user.school_name}</strong></p>}
          <Link to="/onboarding"><Button full size="sm" variant="outline">Update education profile</Button></Link>
        </Card>

        <div className="lg:col-span-2 space-y-5">
          <Card>
            <h3 className="text-base font-bold text-ink mb-4">Edit Profile</h3>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div><Label>Display name</Label><Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} required /></div>
                <div><Label>Phone</Label><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></div>
              </div>
              <div><Label>Bio</Label><Textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
              <Button type="submit" loading={saving}>Save changes</Button>
            </form>
          </Card>

          <Card>
            <h3 className="text-base font-bold text-ink mb-3">Teacher Verification</h3>
            <form onSubmit={handleTeacherApply} className="space-y-3">
              <Textarea rows={2} placeholder="Share the subjects you teach or tutor…" value={teacherStmt} onChange={(e) => setTeacherStmt(e.target.value)} />
              <Button size="sm" type="submit" variant="gold" disabled={!teacherStmt.trim()}>Submit verification</Button>
            </form>
          </Card>

          <Card className="space-y-3">
            <h3 className="text-base font-bold text-ink">Preferences & API</h3>
            <div className="flex items-center justify-between py-2 border-b border-line">
              <div>
                <p className="text-sm font-semibold text-ink">Appearance</p>
                <p className="text-xs text-muted">Currently {isDark ? 'Dark chalkboard' : 'Light parchment'}</p>
              </div>
              <Button size="xs" variant="outline" onClick={toggleTheme}>Toggle theme</Button>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-line">
              <div>
                <p className="text-sm font-semibold text-ink">Data-Saver mode</p>
                <p className="text-xs text-muted">Prefers low-bandwidth video URLs and disables heavy animations</p>
              </div>
              <Button size="xs" variant={dataSaver ? 'primary' : 'outline'} onClick={toggleDataSaver}>
                {dataSaver ? 'Enabled' : 'Disabled'}
              </Button>
            </div>
            <div className="flex items-start gap-2 pt-1 text-xs text-muted">
              <Server className="w-4 h-4 text-brand shrink-0 mt-0.5" />
              <span className="break-all">Connected API: <code className="font-mono text-ink">{API_BASE}</code></span>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
