import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'

interface SkeletonHandoffProps {
  children: React.ReactNode
  loading?: boolean
  className?: string
}

export function SkeletonHandoff({ children, loading = true, className }: SkeletonHandoffProps) {
  const [revealed, setRevealed] = useState(false)

  useEffect(() => {
    if (!loading && !revealed) {
      setRevealed(true)
    }
  }, [loading, revealed])

  if (loading) {
    return (
      <motion.div
        initial={{ clipPath: 'inset(0 100% 0 0)' }}
        animate={{ clipPath: 'inset(0 0 0 0)' }}
        transition={{ duration: 1.2, ease: [0.23, 1, 0.32, 1] }}
        className={`relative overflow-hidden ${className ?? ''}`}
      >
        {/* Shimmer overlay */}
        <motion.div
          animate={{ x: ['-100%', '200%'] }}
          transition={{ duration: 1.5, repeat: Infinity, ease: 'linear' }}
          className="absolute inset-0 h-full w-full bg-gradient-to-r from-transparent via-white/10 to-transparent skew-x-12"
        />
        <div className="relative z-10 animate-pulse">
          {Array(3).fill(0).map((_, i) => (
            <div key={i} className="h-4 bg-white/10 rounded w-3/4 mb-3" />
          ))}
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  )
}
