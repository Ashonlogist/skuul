import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button, Input, Card, toast } from '../../components/ui'
import { AuthLayout } from '../../components/layouts/AuthLayout'
import { useApi, useAppStore } from '../../context/store'
import { isEmail } from '../../lib/utils'

export function ResetPasswordPage() {
  const api = useApi()
  const setSession = useAppStore((s) => s.setSession)
  const setUser = useAppStore((s) => s.setUser)
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [busy, setBusy] = useState(false)

  const token = searchParams.get('token') ?? ''
  const email = searchParams.get('email') ?? ''

  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  if (!token || !email) {
    toast('Invalid or missing reset link.', 'error')
    navigate('/auth')
    return null
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault()
    if (newPassword.length < 8) {
      return toast('Password must be at least 8 characters', 'error')
    }
    if (newPassword !== confirm) {
      return toast('Passwords do not match', 'error')
    }

    setBusy(true)
    const res = await api.resetPassword(email, token, newPassword)
    setBusy(false)

    if (!res.ok) {
      return toast(res.error ?? 'Reset failed', 'error')
    }

    toast('Password reset successfully. You can now sign in.', 'success')
    navigate('/auth')
  }

  return (
    <AuthLayout title="Reset password" subtitle="Create a new password for your account" hero={false}>
      <div className="page" style={{ paddingTop: 24, maxWidth: 420, margin: '0 auto' }}>
        <Card style={{ borderLeft: '3px solid var(--primary)' }}>
          <h2 className="display-md" style={{ marginBottom: 16 }}>
            Reset your password
          </h2>
          <p style={{ color: 'var(--text-2)', marginBottom: 20 }}>
            Enter your new password below. This link expires in 30 minutes.
          </p>
        </Card>

        <form onSubmit={handleReset} className="stack animate-slide-up">
          <Input
            icon="globe"
            label="Email"
            type="email"
            value={email}
            readOnly
            disabled
            style={{ marginBottom: 16 }}
          />
          <Input
            icon="lock"
            label="New password"
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoComplete="new-password"
            placeholder="••••••••"
            hint="Min. 8 characters"
            style={{ marginBottom: 16 }}
          />
          <Input
            icon="shield"
            label="Confirm new password"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            autoComplete="new-password"
            placeholder="••••••••"
            style={{ marginBottom: 24 }}
          />
          <Button type="submit" full size="lg" disabled={busy}>
            {busy ? 'Resetting…' : 'Reset password'}
          </Button>
          <button
            type="button"
            className="btn btn-ghost btn-full"
            onClick={() => navigate('/auth')}
            style={{ fontSize: '0.875rem', marginTop: 8 }}
          >
            Back to sign in
          </button>
        </form>
      </div>
    </AuthLayout>
  )
}
