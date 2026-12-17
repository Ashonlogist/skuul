import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { GraduationCap, Building, ShieldCheck, ArrowRight } from 'lucide-react'
import { MagneticButton } from '../components/ui/magnetic-button'
import { ThemeToggle } from '../components/ui/theme-toggle'

const STEPS = [
  { icon: GraduationCap, title: 'Education level', desc: "Tell us where you're studying." },
  { icon: Building, title: 'School', desc: 'Find or add your school. Join your classmates.' },
  { icon: ShieldCheck, title: 'Verify', desc: 'Confirm your email to unlock all features.' },
]

export function OnboardingPage() {
  const [step, setStep] = useState(0)
  const [educationLevel, setEducationLevel] = useState('')
  const [schoolName, setSchoolName] = useState('')
  const navigate = useNavigate()

  const isLast = step === STEPS.length - 1
  const Icon = STEPS[step].icon

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="min-h-screen flex items-center justify-center px-4"
    >
      <ThemeToggle className="fixed top-6 right-6 z-50" />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md"
      >
        {/* Progress */}
        <div className="mb-8">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            transition={{ duration: 0.5 }}
            className="h-1.5 bg-skuul-accent rounded-full"
          />
          <div className="flex justify-between mt-2 text-xs text-white/50 uppercase tracking-wider">
            {STEPS.map((_, i) => (
              <span key={i} className={`flex items-center gap-1 ${i <= step ? 'text-skuul-white font-medium' : ''}`}>
                {i + 1}
              </span>
            ))}
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-skuul-surface2 border border-white/10 rounded-2xl p-8 shadow-card-lift"
        >
          <div className="text-center mb-6">
            <motion.div className="w-10 h-10 rounded-full bg-skuul-primary/10 text-skuul-primary mx-auto mb-3 flex items-center justify-center">
              <Icon className="w-5 h-5" />
            </motion.div>
            <h2 className="text-2xl font-display font-bold text-skuul-white">{STEPS[step].title}</h2>
            <p className="text-white/60 text-sm mt-2">{STEPS[step].desc}</p>
          </div>

          <form onSubmit={(e) => { e.preventDefault(); nextStep() }} className="space-y-4">
            {step === 0 && (
              <>
                <label className="block text-xs font-medium text-white/60 mb-2">What is your education level?</label>
                <div className="grid grid-cols-2 gap-3">
                  {['JHS', 'SHS', 'University', 'Other'].map((level) => (
                    <button
                      key={level}
                      type="button"
                      onClick={() => setEducationLevel(level)}
                      className={`px-4 py-3 rounded-xl border text-sm font-medium transition-all ${
                        educationLevel === level
                          ? 'bg-skuul-primary border-skuul-primary text-white'
                          : 'bg-white/5 border-white/10 text-white/70 hover:bg-white/10'
                      }`}
                    >
                      {level}
                    </button>
                  ))}
                </div>
              </>
            )}
            {step === 1 && (
              <>
                <label className="block text-xs font-medium text-white/60 mb-2">School name</label>
                <input
                  type="text"
                  value={schoolName}
                  onChange={(e) => setSchoolName(e.target.value)}
                  className="w-full bg-skuul-surface border border-white/10 rounded-xl px-4 py-3 text-skuul-white focus:outline-none focus:border-skuul-accent"
                  placeholder="e.g. Accra High School"
                />
              </>
            )}
            {step === 2 && (
              <>
                <div className="text-center space-y-2">
                  <p className="text-white/70 text-sm">Great! You're almost onboarded.</p>
                  <p className="text-white/50 text-xs">Check your email for the verification code.</p>
                </div>
              </>
            )}
            <div className="flex justify-between mt-6">
              {step > 0 && (
                <button
                  type="button"
                  onClick={() => setStep(step - 1)}
                  className="px-4 py-2 rounded-xl text-white/50 hover:text-white transition-colors"
                >
                  Back
                </button>
              )}
              <MagneticButton
                type="submit"
                size="lg"
                disabled={step === 0 ? !educationLevel : step === 1 ? !schoolName : false}
                variant="primary"
              >
                {isLast ? 'Finish' : <><ArrowRight className="w-4 h-4 mr-2" /> Continue</>}  
              </MagneticButton>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </motion.div>
  )

  function nextStep() {
    if (step === 0 && !educationLevel) return
    if (step === 1 && !schoolName) return
    if (isLast) {
      navigate('/home')
    } else {
      setStep(step + 1)
    }
  }
}
