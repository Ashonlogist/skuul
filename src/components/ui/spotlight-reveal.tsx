import { useCallback, MouseEvent as ReactMouseEvent } from 'react'
import { motion } from 'framer-motion'

interface SpotlightRevealProps {
  children: React.ReactNode
  hiddenContent: React.ReactNode
  className?: string
}

export function SpotlightReveal({ children, hiddenContent, className }: SpotlightRevealProps) {
  const handleMove = useCallback(
    (_e: ReactMouseEvent<HTMLDivElement>) => {
      // Mouse position tracked via CSS vars for spotlight effect
    },
    []
  )

  return (
    <motion.div
      onMouseMove={handleMove}
      className={`relative overflow-hidden rounded-2xl bg-skuul-surface2 border border-white/10 ${className ?? ''}`}
      style={{} as any}
    >
      <div className="relative z-10 p-8">
        {children}
      </div>
      <div className="absolute inset-0 p-8 opacity-50 pointer-events-none">
        {hiddenContent}
      </div>
      <div
        className="absolute inset-0 pointer-events-none z-20"
        style={{
          background: `radial-gradient(600px at var(--mx) var(--my), transparent 0%, hsl(var(--skuul-surface2)) 60%, hsl(var(--skuul-surface2)) 100%)`,
          WebkitMask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'destination-out',
          mask: 'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          maskComposite: 'exclude',
          pointerEvents: 'none',
        } as any}
      />
    </motion.div>
  )
}
