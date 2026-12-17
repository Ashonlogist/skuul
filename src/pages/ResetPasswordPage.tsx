import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Lock, ArrowLeft, Mail } from 'lucide-react'
import { MagneticButton } from '../components/ui/magnetic-button'
import { ThemeToggle } from '../components/ui/theme-toggle'
import { api } from '../context/store'

export function ResetPasswordPage() {
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState<'form' | 'success'>('form')
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token') ?? ''
  const email = searchParams.get('email') ?? ''

  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault()
    if (newPassword.length < 8) return alert('Password must be 8+ characters')
    if (newPassword !== confirm) return alert('Passwords do not match')
    if (!token || !email) return alert('Invalid reset link')

    setBusy(true)
    const res = await api.resetPassword(email, token, newPassword)
    setBusy(false)
    if (!res.ok) return alert(res.error ?? 'Reset failed')
    setStep('success')
  }

  if (!token || !email) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="min-h-screen flex items-center justify-center px-4"
      >
        <ThemeToggle className="fixed top-6 right-6 z-50" />
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-skuul-surface2 border border-white/10 rounded-2xl p-8 shadow-card-lift text-center"
        >
          <Mail className="w-10 h-10 text-white/50 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-skuul-white mb-2">Invalid reset link</h2>
          <p className="text-white/60 text-sm">This link is missing required information.</p>
          <MagneticButton
            onClick={() => navigate('/auth')}
            full
            variant="ghost"
          >
            <ArrowLeft className="w-4 h-4 mr-2" /> Back to sign in
          </MagneticButton>
        </motion.div>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen flex items-center justify-center px-4"
    >
      <ThemeToggle className="fixed top-6 right-6 z-50" />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="w-full max-w-md"
      >
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="text-center mb-8"
        >
          <Lock className="w-8 h-8 text-skuul-accent mx-auto mb-4" />
          <h1 className="text-2xl font-display font-bold text-skuul-white">Reset password</h1>
          <p className="text-white/60 text-sm mt-2">Enter your new password below.</p>
        </motion.div>

        <AnimatePresence>
          {step === 'form' && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-skuul-surface2 border border-white/10 rounded-2xl p-8 shadow-card-lift"
            >
              <form onSubmit={handleReset} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-white/60 mb-1">Email</label>
                  <input
                    type="email"
                    value={email}
                    readOnly
                    className="w-full bg-skuul-surface border border-white/10 rounded-xl px-4 py-3 text-skuul-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-white/60 mb-1">New password</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full bg-skuul-surface border border-white/10 rounded-xl px-4 py-3 text-skuul-white focus:outline-none focus:border-skuul-accent focus:ring-1 focus:ring-skuul-accent"
                    placeholder="••••••••"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-white/60 mb-1">Confirm new password</label>
                  <input
                    type="password"
                    value={confirm}
                    onChange={(e) => setConfirm(e.target.value)}
                    className="w-full bg-skuul-surface border border-white/10 rounded-xl px-4 py-3 text-skuul-white focus:outline-none focus:border-skuul-accent focus:ring-1 focus:ring-skuul-accent"
                    placeholder="••••••••"
                  />
                </div>
                <MagneticButton type="submit" full size="lg" disabled={busy} variant="primary">
                  {busy ? 'Resetting…' : 'Reset password'}
                </MagneticButton>
              </form>
            </motion.div>
          )}
          {step === 'success' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2, type: 'spring', stiffness: 400, damping: 20 }}
              className="bg-skuul-surface2 border border-white/10 rounded-2xl p-8 shadow-card-lift text-center"
            >
              <div className="w-12 h-12 rounded-full bg-green-500/20 flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <h2 className="text-xl font-bold text-skuul-white mb-2">Password reset</h2>
              <p className="text-white/60 text-sm mb-6">Your password has been changed successfully.</p>
              <MagneticButton
                onClick={() => navigate('/auth')}
                full
                variant="primary"
              >
                <ArrowLeft className="w-4 h-4 mr-2" /> Sign in
              </MagneticButton>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  )
}
