import { useRef, useCallback } from 'react'
import { motion, useMotionValue, useSpring } from 'framer-motion'

interface CardLiftProps {
  children: React.ReactNode
  className?: string
}

export function CardLift({ children, className }: CardLiftProps) {
  const ref = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const xSpring = useSpring(x, { stiffness: 200, damping: 25 })
  const ySpring = useSpring(y, { stiffness: 200, damping: 25 })

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const { clientX, clientY } = e
      const { left, top, width, height } = e.currentTarget.getBoundingClientRect()
      const nx = ((clientX - left) / width - 0.5) * 2
      const ny = ((clientY - top) / height - 0.5) * 2
      x.set(nx * 12)
      y.set(ny * 12)
    },
    [x, y]
  )

  const handleMouseLeave = useCallback(() => {
    x.set(0)
    y.set(0)
  }, [x, y])

  return (
    <motion.div
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      whileHover={{ y: -8 }}
      whileTap={{ y: -4, scale: 0.98 }}
      style={{
        x: xSpring,
        y: ySpring,
        boxShadow: `0 ${20 + Math.abs(x.get() * 2)}px ${40 + Math.abs(x.get() * 4)}px -15px rgba(0,0,0,0.7)`,
      } as any}
      className={`relative rounded-2xl bg-skuul-surface2 border border-white/10 overflow-hidden transition-all duration-500 ${className}`}
    >
      <div className="relative z-10 p-6">
        {children}
      </div>
      {/* List parts around the card - gradient mesh that shifts */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
    </motion.div>
  )
}
