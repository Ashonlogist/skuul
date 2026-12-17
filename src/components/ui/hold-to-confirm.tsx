import { useState, useCallback, useRef } from 'react'
import { motion } from 'framer-motion'
import { Trash2 } from 'lucide-react'

interface HoldToConfirmProps {
  onConfirm: () => void
  className?: string
}

export function HoldToConfirm({ onConfirm, className }: HoldToConfirmProps) {
  const [holdProgress, setHoldProgress] = useState(0)
  const timerRef = useRef<number | null>(null)

  const startHold = useCallback(() => {
    setHoldProgress(0)
    let elapsed = 0
    timerRef.current = window.setInterval(() => {
      elapsed += 50
      setHoldProgress(Math.min((elapsed / 1500) * 100, 100))
      if (elapsed >= 1500) {
        if (timerRef.current) clearInterval(timerRef.current)
        setHoldProgress(0)
        onConfirm()
      }
    }, 50)
  }, [onConfirm])

  const stopHold = useCallback(() => {
    if (timerRef.current) clearInterval(timerRef.current)
    let progress = holdProgress
    const drain = window.setInterval(() => {
      progress -= 10
      setHoldProgress(Math.max(progress, 0))
      if (progress <= 0) {
        window.clearInterval(drain)
        setHoldProgress(0)
      }
    }, 50)
  }, [holdProgress])

  return (
    <motion.button
      onPointerDown={startHold}
      onPointerUp={stopHold}
      onPointerLeave={stopHold}
      whileHover={{ scale: 1.05 }}
      className={`relative group flex items-center gap-2 rounded-full bg-white/5 border border-white/10 px-4 py-2 text-skuul-white text-sm font-medium transition-all ${className ?? ''}`}
    >
      <Trash2 className="w-4 h-4 text-red-400" />
      <span className="text-white/80">Hold to delete</span>
      {/* Drain-back progress ring */}
      <motion.div
        animate={{ scaleX: holdProgress / 100 }}
        transition={{ duration: 0.1 }}
        className="absolute left-0 top-0 h-full bg-red-400/30 rounded-full origin-left scale-x-0"
      />
    </motion.button>
  )
}
