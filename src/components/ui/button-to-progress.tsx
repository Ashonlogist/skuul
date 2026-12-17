import { useState } from 'react'
import { motion } from 'framer-motion'

interface ButtonToProgressProps {
  label: string
  onClick: () => void | Promise<void>
  className?: string
}

export function ButtonToProgress({ label, onClick, className }: ButtonToProgressProps) {
  const [state, setState] = useState<'idle' | 'progress' | 'done'>('idle')

  const handleClick = async () => {
    setState('progress')
    try {
      await onClick()
    } catch {
      // noop
    }
    setState('done')
    setTimeout(() => setState('idle'), 1500)
  }

  return (
    <motion.button
      whileTap={{ scale: 0.95 }}
      onClick={handleClick}
      className={`relative group inline-flex items-center justify-center gap-2 rounded-full bg-skuul-primary px-6 py-2.5 text-white font-semibold shadow-glow transition-all duration-500 overflow-hidden ${className ?? ''}`}
    >
      {state === 'idle' && (
        <motion.span
          className="flex items-center gap-2"
        >
          {label}
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
          </svg>
        </motion.span>
      )}
      {state === 'progress' && (
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: '100%' }}
          transition={{ duration: 1, ease: 'ease-out' }}
          className="absolute top-0 left-0 h-[3px] bg-white/30 rounded-full"
        />
      )}
      {state === 'done' && (
        <motion.span
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.3 }}
          className="flex items-center gap-2 text-green-400"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
          </svg>
          Saved
        </motion.span>
      )}
    </motion.button>
  )
}
