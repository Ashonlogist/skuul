import { useState } from 'react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { MagneticButton } from '../components/ui/magnetic-button'
import { ThemeToggle } from '../components/ui/theme-toggle'
import { api } from '../context/store'

type Mode = 'signin' | 'signup' | 'verify'

export function AuthPage() {
  const [mode, setMode] = useState<Mode>('signin')
  const [busy, setBusy] = useState(false)
  const [pendingUserId, setPendingUserId] = useState<string | null>(null)
  const [pendingEmail, setPendingEmail] = useState('')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const emailParam = searchParams.get('email') ?? ''

  const [email, setEmail] = useState(emailParam)
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [confirm, setConfirm] = useState('')
  const [code, setCode] = useState('')

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    const res = await api.login(email, password)
    setBusy(false)
    if (!res.ok || !res.data) return alert(res.error ?? 'Invalid credentials')

    // If email is not verified, send them to the confirm page to finish
    const user = res.data.user
    const emailVerified = user?.emailVerified ?? user?.email_verified ?? 1
    if (emailVerified === 0 || emailVerified === '0' || emailVerified === false) {
      setPendingUserId(user?.id ?? null)
      setPendingEmail(user?.email ?? email)
      setMode('verify')
      return
    }

    localStorage.setItem('skuul.session', JSON.stringify(res.data))
    navigate(user?.onboarded ? '/home' : '/onboarding')
  }

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) return alert('Password must be 8+ chars')
    if (password !== confirm) return alert('Passwords do not match')
    setBusy(true)
    const res = await api.registerBasic({ email, password, displayName: name })
    setBusy(false)
    if (!res.ok || !res.data) return alert(res.error ?? 'Registration failed')
    setPendingUserId(res.data.userId)
    setPendingEmail(email)
    setMode('verify')
  }

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pendingUserId) return
    setBusy(true)
    const res = await api.verifyEmail(pendingUserId, code)
    setBusy(false)
    if (!res.ok) return alert(res.error ?? 'Verification failed')
    setPendingUserId(null)
    navigate(`/auth?mode=signin&email=${encodeURIComponent(pendingEmail)}`)
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen px-4"
    >
      <ThemeToggle className="fixed top-4 left-4 z-50 md:left-auto md:top-6 md:right-6" />
      <motion.div
        className="flex items-center justify-center min-h-screen w-full"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md"
        >
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-center mb-8"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 mb-4">
              <span className="w-2 h-2 rounded-full bg-skuul-accent" />
              <span className="text-xs font-semibold text-white/60 uppercase">Welcome back</span>
            </div>
            <h1 className="text-3xl font-display font-bold text-skuul-white">
              {mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Verify email'}
            </h1>
          </motion.div>

          <CardForm
            mode={mode}
            email={email}
            setEmail={setEmail}
            password={password}
            setPassword={setPassword}
            name={name}
            setName={setName}
            confirm={confirm}
            setConfirm={setConfirm}
            code={code}
            setCode={setCode}
            pendingEmail={pendingEmail}
            pendingUserId={pendingUserId}
            busy={busy}
            onSignIn={handleSignIn}
            onSignUp={handleSignUp}
            onVerify={handleVerify}
          />

          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="mt-6 text-center"
          >
            {mode === 'signin' && (
              <>
                <p className="text-white/50 text-sm mb-3">Don't have an account?</p>
                <Link to="" onClick={(e) => { e.preventDefault(); setMode('signup') }} className="text-skuul-accent font-medium hover:underline">
                  Sign up →
                </Link>
                <p className="text-white/40 text-sm mt-2"><Link to="/reset" className="text-skuul-accent hover:underline">Forgot password?</Link></p>
              </>
            )}
            {mode === 'signup' && (
              <>
                <p className="text-white/50 text-sm">Already have an account?</p>
                <Link to="" onClick={(e) => { e.preventDefault(); setMode('signin') }} className="text-skuul-accent font-medium hover:underline">
                  Sign in →
                </Link>
              </>
            )}
          </motion.div>
        </motion.div>
      </motion.div>
    </motion.div>
  )
}

function CardForm({
  mode,
  email,
  setEmail,
  password,
  setPassword,
  name,
  setName,
  confirm,
  setConfirm,
  code,
  setCode,
  pendingEmail,
  pendingUserId,
  busy,
  onSignIn,
  onSignUp,
  onVerify,
}: {
  mode: Mode
  email: string
  setEmail: (v: string) => void
  password: string
  setPassword: (v: string) => void
  name: string
  setName: (v: string) => void
  confirm: string
  setConfirm: (v: string) => void
  code: string
  setCode: (v: string) => void
  pendingEmail: string
  pendingUserId: string | null
  busy: boolean
  onSignIn: (e: React.FormEvent) => void
  onSignUp: (e: React.FormEvent) => void
  onVerify: (e: React.FormEvent) => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.15 }}
      className="bg-skuul-surface2 border border-white/10 rounded-2xl p-8 shadow-card-lift"
    >
      <form onSubmit={mode === 'verify' ? onVerify : mode === 'signup' ? onSignUp : onSignIn} className="space-y-4">
        {mode === 'signin' && (
          <>
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-skuul-surface border border-white/10 rounded-xl px-4 py-3 text-skuul-white focus:outline-none focus:border-skuul-accent focus:ring-1 focus:ring-skuul-accent"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-skuul-surface border border-white/10 rounded-xl px-4 py-3 text-skuul-white focus:outline-none focus:border-skuul-accent focus:ring-1 focus:ring-skuul-accent"
                placeholder="••••••••"
              />
            </div>
          </>
        )}
        {mode === 'signup' && (
          <>
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1">Full name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-skuul-surface border border-white/10 rounded-xl px-4 py-3 text-skuul-white focus:outline-none focus:border-skuul-accent focus:ring-1 focus:ring-skuul-accent"
                placeholder="Kwame Asante"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-skuul-surface border border-white/10 rounded-xl px-4 py-3 text-skuul-white focus:outline-none focus:border-skuul-accent focus:ring-1 focus:ring-skuul-accent"
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-skuul-surface border border-white/10 rounded-xl px-4 py-3 text-skuul-white focus:outline-none focus:border-skuul-accent focus:ring-1 focus:ring-skuul-accent"
                placeholder="••••••••"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-white/60 mb-1">Confirm password</label>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full bg-skuul-surface border border-white/10 rounded-xl px-4 py-3 text-skuul-white focus:outline-none focus:border-skuul-accent focus:ring-1 focus:ring-skuul-accent"
                placeholder="••••••••"
              />
            </div>
          </>
        )}
        {mode === 'verify' && (
          <>
            <div className="text-center">
              <p className="text-xs font-medium text-white/60 mb-1">Enter the code sent to</p>
              <p className="text-sm text-skuul-white font-medium mb-4">{pendingEmail}</p>
              <input
                type="text"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                className="w-full bg-skuul-surface border border-white/10 rounded-xl px-4 py-4 text-2xl font-mono text-center text-skuul-white focus:outline-none focus:border-skuul-accent letter-spacing-widest"
                placeholder="000000"
              />
            </div>
          </>
        )}
        <MagneticButton
          type="submit"
          full
          size="lg"
          disabled={busy}
          variant="primary"
        >
          {busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : mode === 'signup' ? 'Create account' : 'Verify code'}
        </MagneticButton>
        {mode === 'verify' && pendingUserId && (
          <button
            type="button"
            onClick={() => api.resendVerification(pendingUserId)}
            className="w-full py-2 text-xs text-white/50 hover:text-white/80 transition-colors"
          >
            Didn't receive code? Resend
          </button>
        )}
      </form>
    </motion.div>
  )
}
