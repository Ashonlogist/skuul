import { useState } from 'react'
import { motion } from 'framer-motion'

interface AvatarFanoutProps {
  srcs: string[]
  className?: string
}

export function AvatarFanout({ srcs, className }: AvatarFanoutProps) {
  const [hovered, setHovered] = useState(false)

  return (
    <motion.div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className={`relative inline-block ${className ?? ''}`}
    >
      {srcs.map((src, i) => {
        const offset = hovered ? -(i * 14) : 0
        const z = srcs.length - i
        const scale = hovered ? 1 - i * 0.03 : 1
        return (
          <motion.img
            key={i}
            src={src}
            alt=""
            className="absolute -top-1 -left-1 w-10 h-10 rounded-full border-2 border-skuul-surface2 object-cover shadow-lg"
            style={{
              left: offset,
              zIndex: z,
              transform: `scale(${scale})`,
            }}
            initial={{ scale: 0.8, opacity: 0, y: 10 }}
            animate={{ scale: scale, opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05, duration: 0.3, ease: 'ease-out' }}
          />
        )
      })}
      <motion.div
        whileHover={{ scale: 1.05 }}
        className="relative z-10 w-10 h-10 rounded-full border-2 border-skuul-surface2 object-cover shadow-lg bg-skuul-surface2"
      />
    </motion.div>
  )
}
