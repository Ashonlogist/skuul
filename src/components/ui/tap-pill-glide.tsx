import { useCallback } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'

interface TapPillGlideProps {
  label: string
  onTap: () => void
  className?: string
}

export function TapPillGlide({ label, onTap, className }: TapPillGlideProps) {
  const x = useMotionValue(0)
  const xSpring = useSpring(x, { stiffness: 400, damping: 25 })

  const backOffset = useTransform(xSpring, (v: number) => v * 0.6)

  const handleTap = useCallback(() => {
    x.set(6)
    setTimeout(() => {
      x.set(0)
      onTap()
    }, 200)
  }, [x, onTap])

  return (
    <motion.button
      onTap={handleTap}
      whileTap={{ scale: 0.95 }}
      className={`relative inline-flex items-center gap-2 rounded-full bg-skuul-primary px-5 py-2 text-white font-semibold shadow-glow transition-all ${className ?? ''}`}
    >
      <motion.span
        style={{ x: xSpring } as any}
        className="relative z-10"
      >
        {label}
      </motion.span>
      <motion.span
        style={{ x: backOffset } as any}
        className="absolute inset-0 bg-skuul-accent/20 rounded-full blur-sm pointer-events-none"
      />
    </motion.button>
  )
}
