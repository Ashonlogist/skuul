import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, CheckCircle2, Lock, Mail } from 'lucide-react'
import { api } from '../lib/api'
import { useToast } from '../context/ToastContext'
import { BrandLogo, Button, Input, Label, ThemeToggle } from '../components/ui'

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const emailParam = searchParams.get('email') ?? ''

  const [email, setEmail] = useState(emailParam)
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)

  const navigate = useNavigate()
  const { success } = useToast()

  const handleRequestLink = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim()) return setError('Enter your email address.')
    setBusy(true)
    const res = await api.requestPasswordReset(email.trim())
    setBusy(false)
    if (!res.ok) return setError(res.error ?? 'Failed to send reset link.')
    setDone(true)
    success('Reset email requested.')
  }

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (newPassword.length < 8) return setError('Password must be at least 8 characters.')
    if (newPassword !== confirm) return setError('Passwords do not match.')
    setBusy(true)
    const res = await api.resetPassword(emailParam, token, newPassword)
    setBusy(false)
    if (!res.ok) return setError(res.error ?? 'Reset failed.')
    setDone(true)
    success('Password updated successfully.')
  }

  const hasToken = Boolean(token && emailParam)

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col">
      <div className="flex items-center justify-between px-4 sm:px-8 h-16 border-b border-line bg-surface">
        <Link to="/"><BrandLogo /></Link>
        <ThemeToggle />
      </div>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 paper-grid">
        <div className="w-full max-w-md skuul-card p-7 space-y-5">
          {done ? (
            <div className="text-center space-y-3 py-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 text-emerald-accent flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h1 className="text-xl font-bold text-ink">
                {hasToken ? 'Password reset complete' : 'Check your email'}
              </h1>
              <p className="text-sm text-muted">
                {hasToken
                  ? 'You can now sign in with your new password.'
                  : 'If an account matches that address, a reset link has been sent.'}
              </p>
              <Button full onClick={() => navigate('/auth')}>
                <ArrowLeft className="w-4 h-4" /> Back to sign in
              </Button>
            </div>
          ) : hasToken ? (
            <>
              <div className="text-center space-y-1.5">
                <Lock className="w-7 h-7 text-brand mx-auto" />
                <h1 className="text-2xl font-bold text-ink">Set a new password</h1>
                <p className="text-xs text-muted">{emailParam}</p>
              </div>
              {error && (
                <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-700 dark:text-red-400">
                  {error}
                </div>
              )}
              <form onSubmit={handleConfirm} className="space-y-4">
                <div>
                  <Label htmlFor="np">New password</Label>
                  <Input id="np" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="8+ characters" required />
                </div>
                <div>
                  <Label htmlFor="npc">Confirm password</Label>
                  <Input id="npc" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="Repeat password" required />
                </div>
                <Button type="submit" full loading={busy} size="lg">Reset password</Button>
              </form>
            </>
          ) : (
            <>
              <div className="text-center space-y-1.5">
                <Mail className="w-7 h-7 text-brand mx-auto" />
                <h1 className="text-2xl font-bold text-ink">Request a reset link</h1>
                <p className="text-xs text-muted">Enter the email tied to your Skuul account.</p>
              </div>
              {error && (
                <div className="px-3 py-2 rounded-xl bg-red-500/10 border border-red-500/25 text-xs text-red-700 dark:text-red-400">
                  {error}
                </div>
              )}
              <form onSubmit={handleRequestLink} className="space-y-4">
                <div>
                  <Label htmlFor="req-email">Email</Label>
                  <Input id="req-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
                </div>
                <Button type="submit" full loading={busy} size="lg">Send reset link</Button>
                <Link to="/auth" className="block text-center text-xs text-muted hover:text-ink pt-1">
                  Back to sign in
                </Link>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  )
}
