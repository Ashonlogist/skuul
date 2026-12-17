import { useRef, useState, useCallback } from 'react'
import { motion } from 'framer-motion'

interface BeforeAfterHeroProps {
  beforeImage: string
  afterImage: string
  beforeLabel?: string
  afterLabel?: string
  className?: string
}

export function BeforeAfterHero({
  beforeImage,
  afterImage,
  beforeLabel = 'Before',
  afterLabel = 'After',
  className,
}: BeforeAfterHeroProps) {
  const [position, setPosition] = useState(50)
  const containerRef = useRef<HTMLDivElement>(null)

  const handleWindowMove = useCallback(
    (e: MouseEvent) => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const x = e.clientX - rect.left
      const p = Math.max(0, Math.min(100, (x / rect.width) * 100))
      setPosition(p)
    },
    []
  )

  return (
    <motion.div
      ref={containerRef}
      onMouseDown={(e) => {
        handleWindowMove(e.nativeEvent)
        window.addEventListener('mousemove', handleWindowMove)
      }}
      onMouseUp={() => window.removeEventListener('mousemove', handleWindowMove)}
      onMouseLeave={() => window.removeEventListener('mousemove', handleWindowMove)}
      className={`relative w-full h-96 rounded-2xl overflow-hidden shadow-card-lift cursor-pointer ${className ?? ''}`}
    >
      {/* After image - full */}
      <div className="absolute inset-0 w-full h-full">
        <img
          src={afterImage}
          alt={afterLabel}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </div>
      {/* Before image - clipped wipe from left */}
      <motion.div
        animate={{ width: `${position}%` }}
        transition={{ duration: 0.1 }}
        className="absolute inset-0 h-full overflow-hidden"
      >
        <img
          src={beforeImage}
          alt={beforeLabel}
          className="w-full h-full object-cover"
          loading="lazy"
        />
      </motion.div>
      {/* Divider */}
      <motion.div
        animate={{ left: `${position}%` }}
        transition={{ duration: 0.1 }}
        className="absolute top-0 bottom-0 w-2 bg-white border-l border-r border-white/30 rounded-full shadow-lg z-20 cursor-ew-resize"
      />
      {/* Labels */}
      <div className="absolute top-4 left-4 z-30">
        <span className="bg-skuul-surface2 px-2 py-1 rounded text-xs text-white/80 backdrop-blur">
          {beforeLabel}
        </span>
      </div>
      <div className="absolute top-4 right-4 z-30 text-right">
        <span className="bg-skuul-surface2 px-2 py-1 rounded text-xs text-white/80 backdrop-blur">
          {afterLabel}
        </span>
      </div>
    </motion.div>
  )
}
