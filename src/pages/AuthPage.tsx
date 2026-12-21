import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Mail, ShieldCheck, KeyRound } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { useToast } from '../context/ToastContext'
import { BrandLogo, Button, Input, Label, ThemeToggle } from '../components/ui'
import { isTruthyFlag } from '../lib/utils'

type Mode = 'signin' | 'signup' | 'verify' | 'forgot'

export function AuthPage() {
  const [searchParams] = useSearchParams()
  const initialMode = (searchParams.get('mode') as Mode) || 'signin'
  const [mode, setMode] = useState<Mode>(
    ['signin', 'signup', 'verify', 'forgot'].includes(initialMode) ? initialMode : 'signin'
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)
  const [pendingEmail, setPendingEmail] = useState(searchParams.get('email') ?? '')

  const [email, setEmail] = useState(searchParams.get('email') ?? '')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [confirm, setConfirm] = useState('')
  const [code, setCode] = useState('')

  const navigate = useNavigate()
  const { setSessionData, user } = useAuth()
  const { success, error: showError, info } = useToast()

  useEffect(() => {
    if (user && mode === 'signin') {
      navigate(isTruthyFlag(user.onboarded) ? '/home' : '/onboarding', { replace: true })
    }
  }, [user, mode, navigate])

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy(true)
    const res = await api.login(email.trim(), password)
    setBusy(false)
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Incorrect email or password')
      return
    }
    const loggedUser = res.data.user
    if (!isTruthyFlag(loggedUser.email_verified)) {
      setPendingUserId(loggedUser.id)
      setPendingEmail(loggedUser.email)
      setMode('verify')
      info('Please verify your email to continue.')
      return
    }
    setSessionData(res.data)
    success(`Welcome back, ${loggedUser.display_name}!`)
    navigate(isTruthyFlag(loggedUser.onboarded) ? '/home' : '/onboarding')
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!name.trim()) return setError('Full name is required.')
    if (!email.trim()) return setError('Email is required.')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirm) return setError('Passwords do not match.')

    setBusy(true)
    const res = await api.registerBasic({
      email: email.trim(),
      password,
      displayName: name.trim(),
      phone: phone.trim() || undefined,
    })
    setBusy(false)
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Registration failed')
      return
    }
    setPendingUserId(res.data.userId)
    setPendingEmail(email.trim())
    setMode('verify')
    success('Account created! Enter the 6-digit verification code sent to your email.')
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!pendingUserId) return setError('Missing user ID. Please sign in or register again.')
    if (code.trim().length !== 6) return setError('Enter the 6-digit verification code.')

    setBusy(true)
    const res = await api.verifyEmail(pendingUserId, code.trim())
    setBusy(false)
    if (!res.ok) {
      setError(res.error ?? 'Invalid verification code')
      return
    }
    success('Email verified! You can now sign in.')
    setEmail(pendingEmail)
    setPassword('')
    setCode('')
    setPendingUserId(null)
    setMode('signin')
  }

  const handleResend = async () => {
    if (!pendingUserId) return
    const res = await api.resendVerification(pendingUserId)
    if (res.ok) info('A new verification code has been sent.')
    else showError(res.error ?? 'Could not resend code.')
  }

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!email.trim()) return setError('Enter your account email.')
    setBusy(true)
    const res = await api.requestPasswordReset(email.trim())
    setBusy(false)
    if (!res.ok) {
      setError(res.error ?? 'Unable to request password reset.')
      return
    }
    success('If an account exists for that email, a reset link has been sent.')
    setMode('signin')
  }

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col">
      <div className="flex items-center justify-between px-4 sm:px-8 h-16 border-b border-line bg-surface">
        <Link to="/">
          <BrandLogo />
        </Link>
        <ThemeToggle />
      </div>

      <div className="flex-1 flex items-center justify-center p-4 sm:p-8 paper-grid">
        <div className="w-full max-w-md space-y-5">
          <div className="text-center space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">
              {mode === 'signin' && 'Sign in to Skuul'}
              {mode === 'signup' && 'Create your account'}
              {mode === 'verify' && 'Verify your email'}
              {mode === 'forgot' && 'Reset your password'}
            </h1>
            <p className="text-sm text-muted">
              {mode === 'signin' && 'Pick up your courses, live classrooms, and notes.'}
              {mode === 'signup' && 'Join as a learner or creator across BECE, WASSCE, and university.'}
              {mode === 'verify' && `Enter the 6-digit code sent to ${pendingEmail}`}
              {mode === 'forgot' && 'We’ll email a link to reset your password.'}
            </p>
          </div>

          <div className="skuul-card p-6 sm:p-7">
            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs font-medium text-red-700 dark:text-red-400">
                {error}
              </div>
            )}

            {mode === 'signin' && (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <Label htmlFor="password" className="mb-0">Password</Label>
                    <button
                      type="button"
                      onClick={() => { setError(null); setMode('forgot') }}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" full loading={busy} size="lg">
                  Sign in
                </Button>
              </form>
            )}

            {mode === 'signup' && (
              <form onSubmit={handleSignUp} className="space-y-4">
                <div>
                  <Label htmlFor="name">Full name</Label>
                  <Input
                    id="name"
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="su-email">Email</Label>
                  <Input
                    id="su-email"
                    type="email"
                    autoComplete="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="su-phone">Phone (optional)</Label>
                  <Input
                    id="su-phone"
                    type="tel"
                    placeholder="024 XXX XXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <Label htmlFor="su-pass">Password</Label>
                    <Input
                      id="su-pass"
                      type="password"
                      autoComplete="new-password"
                      placeholder="8+ characters"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="su-confirm">Confirm</Label>
                    <Input
                      id="su-confirm"
                      type="password"
                      autoComplete="new-password"
                      placeholder="Repeat password"
                      value={confirm}
                      onChange={(e) => setConfirm(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <Button type="submit" full loading={busy} size="lg">
                  Create account
                </Button>
              </form>
            )}

            {mode === 'verify' && (
              <form onSubmit={handleVerify} className="space-y-4">
                <div className="flex justify-center">
                  <div className="w-12 h-12 rounded-2xl bg-brand-soft text-brand flex items-center justify-center">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                </div>
                <div>
                  <Label htmlFor="code" className="text-center">6-digit code</Label>
                  <Input
                    id="code"
                    inputMode="numeric"
                    maxLength={6}
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    className="text-center text-2xl font-mono tracking-[0.4em] py-3"
                    placeholder="000000"
                    required
                  />
                </div>
                <Button type="submit" full loading={busy} size="lg">
                  Verify email
                </Button>
                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => { setError(null); setMode('signin') }}
                    className="text-muted hover:text-ink inline-flex items-center gap-1"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  {pendingUserId && (
                    <button
                      type="button"
                      onClick={handleResend}
                      className="text-brand font-semibold hover:underline"
                    >
                      Resend code
                    </button>
                  )}
                </div>
              </form>
            )}

            {mode === 'forgot' && (
              <form onSubmit={handleForgot} className="space-y-4">
                <div className="flex justify-center">
                  <div className="w-12 h-12 rounded-2xl bg-brand-soft text-brand flex items-center justify-center">
                    <KeyRound className="w-6 h-6" />
                  </div>
                </div>
                <div>
                  <Label htmlFor="fg-email">Account email</Label>
                  <Input
                    id="fg-email"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <Button type="submit" full loading={busy} size="lg">
                  <Mail className="w-4 h-4" /> Send reset link
                </Button>
                <button
                  type="button"
                  onClick={() => { setError(null); setMode('signin') }}
                  className="w-full text-center text-xs text-muted hover:text-ink pt-1"
                >
                  Back to sign in
                </button>
              </form>
            )}
          </div>

          <p className="text-center text-sm text-muted">
            {mode === 'signin' ? (
              <>
                New to Skuul?{' '}
                <button
                  type="button"
                  onClick={() => { setError(null); setMode('signup') }}
                  className="font-semibold text-brand hover:underline"
                >
                  Create an account
                </button>
              </>
            ) : mode === 'signup' ? (
              <>
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => { setError(null); setMode('signin') }}
                  className="font-semibold text-brand hover:underline"
                >
                  Sign in
                </button>
              </>
            ) : null}
          </p>
        </div>
      </div>
    </div>
  )
}
