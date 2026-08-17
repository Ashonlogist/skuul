import { useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Button, Input, Card, toast } from '../../components/ui'
import { AuthLayout } from '../../components/layouts/AuthLayout'
import { Brand } from '../../components/layouts/AppLayout'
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

  return (
    <AuthLayout title={mode === 'signup' ? t('auth.signUpTitle') : mode === 'verify' ? t('auth.verifyEmail') : t('auth.signInTitle')}>
      <div className="page" style={{ paddingTop: 20 }}>
        {isLocal && (
          <Card className="small" style={{ marginBottom: 14 }}>
            <strong className="gold-text">Local demo mode</strong> — the backend is simulated in your browser. Demo accounts:
            <br />
            Teacher: <code>maame.akos@skuul.app</code> / <code>Password123!</code>
            <br />
            Skuuldent: <code>kojo@student.univ.edu</code> / <code>Password123!</code>
            <br />
            Admin: <Link to="/admin">/admin</Link> → <code>ashonlogist</code> / <code>Ashinting@1st</code>
          </Card>
        )}

        {mode === 'signin' && (
          <form onSubmit={handleSignIn} className="stack">
            <Input label={t('auth.email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <Input label={t('auth.password')} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('auth.signIn')}</Button>
            <button type="button" className="btn btn-ghost" onClick={() => setMode('reset')}>{t('auth.forgotPassword')}</button>
            <div className="divider" />
            <Button type="button" variant="secondary" full onClick={() => setMode('signup')}>{t('auth.signUp')}</Button>
          </form>
        )}

        {mode === 'signup' && (
          <form onSubmit={handleSignUp} className="stack">
            <Input label={t('auth.fullName')} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
            <Input label={t('auth.email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            <Input label={`${t('auth.phone')} (${t('common.optional')})`} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <Input label={t('auth.password')} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" hint="Min. 8 characters" required />
            <Input label={t('auth.confirmPassword')} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
            <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('auth.continue')}</Button>
            <button type="button" className="btn btn-ghost" onClick={() => setMode('signin')}>{t('common.back')}</button>
          </form>
        )}

        {mode === 'verify' && (
          <form onSubmit={handleVerify} className="stack">
            <Card>
              <p>{t('auth.verifyEmailBody')}</p>
              <p className="small muted">
                {t('auth.email')}: <strong>{pendingEmail}</strong>
              </p>
              {isLocal && (
                <p className="small faint">In local mode the 6-digit code is printed to the browser console (devtools).</p>
              )}
            </Card>
            <Input label={t('auth.otpLabel')} inputMode="numeric" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} placeholder="000000" required />
            <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('auth.verifyEmail')}</Button>
            <button type="button" className="btn btn-ghost" onClick={() => pendingUserId && api.resendVerification(pendingUserId).then(() => toast(t('auth.resendCode'), 'success'))}>
              {t('auth.resendCode')}
            </button>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleReset} className="stack">
            <Input label={t('auth.email')} type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            <Button type="submit" full size="lg" disabled={busy}>{busy ? t('common.loading') : t('auth.forgotPassword')}</Button>
            <button type="button" className="btn btn-ghost" onClick={() => setMode('signin')}>{t('common.back')}</button>
          </form>
        )}
      </div>
    </AuthLayout>
  )
}
