import { useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Input, Card, toast } from '../../components/ui'
import { AuthLayout } from '../../components/layouts/AuthLayout'
import { useApi, useAppStore } from '../../context/store'
import { isEmail } from '../../lib/utils'
import { providerKind } from '../../lib/providers/local'

type Mode = 'signin' | 'signup' | 'verify' | 'reset'

export function AuthPage() {
  const { t } = useTranslation()
  const api = useApi()
  const navigate = useNavigate()
  const setSession = useAppStore((s) => s.setSession)
  const setUser = useAppStore((s) => s.setUser)
  const [searchParams] = useSearchParams()
  const initialMode = (searchParams.get('mode') === 'signup' ? 'signup' : 'signin') as Mode

  const [mode, setMode] = useState<Mode>(initialMode)
  const [busy, setBusy] = useState(false)
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)
  const [pendingEmail, setPendingEmail] = useState('')

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [code, setCode] = useState('')

  const isLocal = providerKind() === 'local'

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await api.login(email, password)
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? t('auth.invalidCredentials'), 'error')
    setSession({ authUserId: res.data.authUserId, user: res.data.user })
    setUser(res.data.user)
    navigate(res.data.user.onboarded ? '/home' : '/onboarding')
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault()
    if (!isEmail(email)) return toast(t('auth.invalidCredentials'), 'error')
    if (password.length < 8) return toast('Password must be at least 8 characters', 'error')
    if (password !== confirm) return toast('Passwords do not match', 'error')
    setBusy(true)
    const res = await api.registerBasic({ email, password, displayName: name, phone })
    setBusy(false)
    if (!res.ok || !res.data) return toast(res.error ?? 'Registration failed', 'error')
    setPendingUserId(res.data.userId)
    setPendingEmail(email)
    setMode('verify')
  }

  async function handleVerify(e: React.FormEvent) {
    e.preventDefault()
    if (!pendingUserId) return
    setBusy(true)
    const res = await api.verifyEmail(pendingUserId, code)
    setBusy(false)
    if (!res.ok) return toast(res.error ?? 'Verification failed', 'error')
    toast(t('auth.emailVerified'), 'success')
    navigate('/onboarding')
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    const res = await api.requestPasswordReset(email)
    setBusy(false)
    if (res.ok) {
      toast(t('auth.resetSent'), 'success')
      setMode('signin')
    } else {
      toast(res.error ?? t('common.error'), 'error')
    }
  }

  const modeTitle: Record<Mode, string> = {
    signup: t('auth.signUpTitle'),
    verify: t('auth.verifyEmail'),
    signin: t('auth.signInTitle'),
    reset: t('auth.forgotPassword'),
  }

  return (
    <AuthLayout title={modeTitle[mode]} subtitle={mode === 'signup' ? 'Join the community' : mode === 'signin' ? 'Welcome back' : undefined}>
      <div className="page animate-fade-in" style={{ paddingTop: 24, maxWidth: 420, margin: '0 auto' }}>
        {isLocal && (
          <Card style={{ marginBottom: 20, borderLeft: '3px solid var(--accent)' }}>
            <div className="subheading gold-text" style={{ marginBottom: 4 }}>Local demo mode</div>
            <div className="small" style={{ color: 'var(--text-2)', lineHeight: 1.5 }}>
              The backend is simulated in your browser. Demo accounts:<br />
              Teacher: <code style={{ fontFamily: 'var(--font-mono)', background: 'var(--surface-2)', padding: '1px 5px', borderRadius: 4 }}>maame.akos@skuul.app</code> / <code style={{ fontFamily: 'var(--font-mono)', background: 'var(--surface-2)', padding: '1px 5px', borderRadius: 4 }}>Password123!</code><br />
              Skuuldent: <code style={{ fontFamily: 'var(--font-mono)', background: 'var(--surface-2)', padding: '1px 5px', borderRadius: 4 }}>kojo@student.univ.edu</code> / <code style={{ fontFamily: 'var(--font-mono)', background: 'var(--surface-2)', padding: '1px 5px', borderRadius: 4 }}>Password123!</code><br />
              Admin: <Link to="/admin" style={{ color: 'var(--primary)' }}>/admin</Link> → <code style={{ fontFamily: 'var(--font-mono)', background: 'var(--surface-2)', padding: '1px 5px', borderRadius: 4 }}>ashonlogist</code> / <code style={{ fontFamily: 'var(--font-mono)', background: 'var(--surface-2)', padding: '1px 5px', borderRadius: 4 }}>Ashinting@1st</code>
            </div>
          </Card>
        )}

        {mode === 'signin' && (
          <form onSubmit={handleSignIn} className="stack animate-slide-up">
            <h2 className="display-md" style={{ marginBottom: 4 }}>{t('auth.signInTitle')}</h2>
            <p className="subheading" style={{ marginBottom: 16 }}>Enter your credentials to continue</p>
            <Input icon="globe" label={t('auth.email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" />
            <Input icon="lock" label={t('auth.password')} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" placeholder="••••••••" />
            <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('auth.signIn')}</Button>
            <button type="button" className="btn btn-ghost btn-full" onClick={() => setMode('reset')} style={{ fontSize: '0.875rem' }}>{t('auth.forgotPassword')}</button>
            <div className="divider" />
            <Button type="button" variant="secondary" full onClick={() => setMode('signup')}>{t('auth.signUp')}</Button>
          </form>
        )}

        {mode === 'signup' && (
          <form onSubmit={handleSignUp} className="stack animate-slide-up">
            <h2 className="display-md" style={{ marginBottom: 4 }}>{t('auth.signUpTitle')}</h2>
            <p className="subheading" style={{ marginBottom: 16 }}>Create your account in seconds</p>
            <Input icon="profile" label={t('auth.fullName')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" placeholder="Kwame Asante" required />
            <Input icon="globe" label={t('auth.email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" placeholder="you@example.com" required />
            <Input icon="notifications" label={`${t('auth.phone')} (${t('common.optional')})`} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+233 XX XXX XXXX" />
            <Input icon="lock" label={t('auth.password')} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" hint="Min. 8 characters" placeholder="••••••••" required />
            <Input icon="shield" label={t('auth.confirmPassword')} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" placeholder="••••••••" required />
            <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('auth.continue')}</Button>
            <button type="button" className="btn btn-ghost btn-full" onClick={() => setMode('signin')} style={{ fontSize: '0.875rem' }}>{t('common.back')}</button>
          </form>
        )}

        {mode === 'verify' && (
          <form onSubmit={handleVerify} className="stack animate-slide-up">
            <h2 className="display-md" style={{ marginBottom: 4 }}>{t('auth.verifyEmail')}</h2>
            <Card style={{ borderLeft: '3px solid var(--primary)' }}>
              <p style={{ margin: 0, fontSize: '0.875rem', lineHeight: 1.5 }}>{t('auth.verifyEmailBody')}</p>
              <p className="small" style={{ color: 'var(--text-2)', marginTop: 8, margin: 0 }}>
                {t('auth.email')}: <strong style={{ color: 'var(--primary)' }}>{pendingEmail}</strong>
              </p>
              {isLocal && (
                <p className="small" style={{ color: 'var(--text-3)', marginTop: 8, margin: 0 }}>
                  In local mode the 6-digit code is printed to the browser console (devtools).
                </p>
              )}
            </Card>
            <Input label={t('auth.otpLabel')} inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} placeholder="000000" required style={{ textAlign: 'center', fontFamily: 'var(--font-mono)', fontSize: '1.5rem', letterSpacing: 8 }} />
            <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('auth.verifyEmail')}</Button>
            <button type="button" className="btn btn-ghost btn-full" onClick={() => pendingUserId && api.resendVerification(pendingUserId).then(() => toast(t('auth.resendCode'), 'success'))} style={{ fontSize: '0.875rem' }}>
              {t('auth.resendCode')}
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleReset} className="stack animate-slide-up">
            <h2 className="display-md" style={{ marginBottom: 4 }}>{t('auth.forgotPassword')}</h2>
            <p className="subheading" style={{ marginBottom: 16 }}>We'll send you a reset link</p>
            <Input icon="globe" label={t('auth.email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" required />
            <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('auth.forgotPassword')}</Button>
            <button type="button" className="btn btn-ghost btn-full" onClick={() => setMode('signin')} style={{ fontSize: '0.875rem' }}>{t('common.back')}</button>
          </form>
        )}
      </div>
    </AuthLayout>
  )
}
