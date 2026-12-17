import { useState } from 'react'
import { motion } from 'framer-motion'

interface Notification {
  id: string
  title: string
  time: string
}

interface ToeStackProps {
  items: Notification[]
  className?: string
}

export function ToeStack({ items, className }: ToeStackProps) {
  const [expanded, setExpanded] = useState(false)

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      onClick={() => setExpanded(!expanded)}
      className={`relative inline-block cursor-pointer ${className ?? ''}`}
    >
      {items.map((item, i) => {
        const opacity = expanded ? 1 : i === items.length - 1 ? 1 : 0.5
        const y = expanded ? 0 : -i * 12
        const scale = expanded ? 1 : 1 - i * 0.03
        return (
          <motion.div
            key={item.id}
            className="absolute top-0 left-0"
            style={{
              transform: `translateY(${y}px) scale(${scale})`,
              opacity,
            }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity, y, scale }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ delay: i * 0.03, duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
          >
            <div className="w-48 h-12 bg-skuul-surface2 border border-white/10 rounded-lg p-3 shadow-card flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-skuul-white">{item.title}</div>
                <div className="text-xs text-white/50">{item.time}</div>
              </div>
              <div className="w-2 h-2 rounded-full bg-skuul-accent" />
            </div>
          </motion.div>
        )
      })}
      <motion.button
        onClick={() => setExpanded(!expanded)}
        whileHover={{ scale: 1.1 }}
        className="relative z-50 w-10 h-10 rounded-full bg-skuul-surface2 border border-white/10 flex items-center justify-center text-skuul-accent"
      >
        {expanded ? (
          <motion.path d="M6 6l6 6M6 12l6-6" className="text-skuul-accent" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M12 6v6m0 0v6m0-6h6m-6 0H6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        )}
      </motion.button>
    </motion.div>
  )
}
