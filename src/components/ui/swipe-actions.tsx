import { useRef, useCallback } from 'react'
import { motion, useMotionValue, useTransform, useSpring } from 'framer-motion'

interface SwipeActionsProps {
  children: React.ReactNode
  actions: React.ReactNode
  className?: string
}

export function SwipeActions({ children, actions, className }: SwipeActionsProps) {
  const x = useMotionValue(0)
  const xSpring = useSpring(x, { stiffness: 300, damping: 30 })
  const containerRef = useRef<HTMLDivElement>(null)

  // Actions stretch behind as row slides
  const actionsScale = useTransform(xSpring, (v) => Math.min(Math.abs(v) / 60, 1))

  const handlePan = useCallback(
    (_: any, info: any) => {
      if (info.event.point) {
        x.set(info.event.point.x - info.event.point.startX)
      }
    },
    [x]
  )

  const handlePanEnd = useCallback(
    (_: any, info: any) => {
      if (info.event.point) {
        const velocity = info.event.point.velocity.x
        const offset = info.event.point.x - info.event.point.startX
        if (Math.abs(offset) > 50 || Math.abs(velocity) > 300) {
          x.set(offset > 0 ? 80 : -80)
        } else {
          x.set(0)
        }
      }
    },
    [x]
  )

  return (
    <motion.div
      ref={containerRef}
      className={`relative group overflow-hidden rounded-xl bg-skuul-surface2 border border-white/10 ${className ?? ''}`}
    >
      {/* Actions stretch behind the row */}
      <motion.div
        style={{
          x: xSpring,
          opacity: actionsScale,
        }}
        className="absolute inset-0 flex items-center pl-6 pr-4 text-white font-semibold"
      >
        {actions}
      </motion.div>

      <motion.div
        layout
        drag="x"
        dragConstraints={{ left: -80, right: 0 }}
        dragElastic={0.4}
        onDrag={handlePan}
        onDragEnd={handlePanEnd}
        style={{ x: xSpring }}
        className="relative z-10 p-4 transition-all duration-300"
      >
        {children}
      </motion.div>
    </motion.div>
  )
}
