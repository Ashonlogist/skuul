import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'

interface SplitFlapHeadlineProps {
  text: string
  className?: string
}

const FLAP_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 .,!?-'

export function SplitFlapHeadline({ text, className }: SplitFlapHeadlineProps) {
  const [flaps, setFlaps] = useState<string[]>(text.split(''))

  useEffect(() => {
    const target = text.split('')
    const current = [...flaps]
    let step = 0
    const maxSteps = 8

    const timer = setInterval(() => {
      step++
      const next = [...current]
      for (let i = 0; i < target.length; i++) {
        if (next[i] !== target[i]) {
          const p = step / maxSteps
          if (p > i / target.length) {
            next[i] = target[i]
          } else {
            next[i] = FLAP_CHARS[Math.floor(Math.random() * FLAP_CHARS.length)]
          }
        }
      }
      setFlaps(next)
      if (next.join('') === target.join('') || step >= maxSteps * target.length) {
        clearInterval(timer)
      }
    }, 60)

    return () => clearInterval(timer)
  }, [text, flaps])

  return (
    <div className={`flex gap-1 ${className ?? ''}`}>
      {flaps.map((char, i) => (
        <motion.div
          key={i}
          className="flex items-center justify-center w-6 h-8 border border-white/10 rounded bg-skuul-surface2 font-mono font-bold text-skuul-white"
          initial={{ rotateX: 90 }}
          animate={{ rotateX: 0 }}
          transition={{ delay: i * 0.04, duration: 0.4, ease: 'ease-out' }}
        >
          {char}
        </motion.div>
      ))}
    </div>
  )
}
