import { useRef, useCallback } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'

interface VelocityTiltProps {
  children: React.ReactNode
  className?: string
}

export function VelocityTilt({ children, className }: VelocityTiltProps) {
  const ref = useRef<HTMLDivElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const vx = useMotionValue(0)
  const vy = useMotionValue(0)

  const xSpring = useSpring(x, { stiffness: 200, damping: 30 })
  const ySpring = useSpring(y, { stiffness: 200, damping: 30 })

  const tiltX = useTransform(vx, (v) => v * 0.1)
  const tiltY = useTransform(vy, (v) => -v * 0.1)

  const handleDrag = useCallback(
    (_: any, info: any) => {
      if (info.event.point) {
        const { point, velocity } = info.event
        const rect = ref.current!.getBoundingClientRect()
        const nx = (point.x - rect.left - rect.width / 2) / (rect.width / 2)
        const ny = (point.y - rect.top - rect.height / 2) / (rect.height / 2)
        x.set(nx * 20)
        y.set(ny * 20)
        vx.set(velocity.x)
        vy.set(velocity.y)
      }
    },
    [x, y, vx, vy]
  )

  const handleDragEnd = useCallback(() => {
    x.set(0)
    y.set(0)
    vx.set(0)
    vy.set(0)
  }, [x, y, vx, vy])

  return (
    <motion.div
      ref={ref}
      drag
      dragConstraints={ref}
      dragElastic={0.3}
      onDrag={handleDrag}
      onDragEnd={handleDragEnd}
      style={{
        x: xSpring,
        y: ySpring,
        rotateX: tiltY,
        rotateY: tiltX,
      } as any}
      className={`relative inline-block cursor-grab active:cursor-grabbing transition-transform duration-100 ${className ?? ''}`}
    >
      {children}
    </motion.div>
  )
}
