import { useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'

interface LiquidDistortionProps {
  children: React.ReactNode
  className?: string
}

export function LiquidDistortion({ children, className }: LiquidDistortionProps) {
  const [distort, setDistort] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = containerRef.current
    if (!el) return
    const onEnter = () => setDistort(true)
    const onLeave = () => setDistort(false)
    el.addEventListener('mouseenter', onEnter)
    el.addEventListener('mouseleave', onLeave)
    return () => {
      el.removeEventListener('mouseenter', onEnter)
      el.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  return (
    <motion.div
      ref={containerRef}
      whileHover={{ scale: 1.01 }}
      style={{
        filter: distort ? 'url(#liquid)' : 'none',
      } as any}
      className={`relative overflow-hidden rounded-2xl bg-skuul-surface2 border border-white/10 ${className ?? ''}`}
    >
      <svg className="hidden">
        <defs>
          <filter id="liquid">
            <feTurbulence type="turbulence" baseFrequency="0.02" numOctaves="3" result="turbulence" />
            <feDisplacementMap in="SourceGraphic" in2="turbulence" scale={distort ? 15 : 0} />
          </filter>
        </defs>
      </svg>
      <div className="p-8">{children}</div>
    </motion.div>
  )
}
