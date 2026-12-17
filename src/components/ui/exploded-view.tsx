import { useState, useRef, useEffect } from 'react'
import { motion } from 'framer-motion'

interface Layer {
  id: string
  label: string
  content: React.ReactNode
}

interface ExplodedViewProps {
  layers: Layer[]
  className?: string
}

export function ExplodedView({ layers, className }: ExplodedViewProps) {
  const [exploded, setExploded] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const onScroll = () => {
      const st = el.scrollTop
      const max = el.scrollHeight - el.clientHeight
      const p = Math.min(st / max, 1)
      setExploded(p > 0.5)
    }
    el.addEventListener('scroll', onScroll)
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <motion.div
      ref={scrollRef}
      whileHover={{ scale: 1.01 }}
      className={`relative h-[600px] overflow-auto border border-white/10 rounded-2xl bg-skuul-surface2 ${className ?? ''}`}
    >
      <div className="h-200" />
      {layers.map((layer, i) => {
        const offset = exploded ? i * -40 : 0
        const scale = exploded ? 1 - i * 0.05 : 1
        const opacity = exploded ? 1 - i * 0.08 : 1
        return (
          <motion.div
            key={layer.id}
            className="relative mx-4 my-8 rounded-xl overflow-hidden border border-white/10 shadow-card"
            style={{
              transform: `translateY(${offset}px) scale(${scale})`,
              opacity,
            }}
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05, duration: 0.5 }}
          >
            <div className="absolute -top-4 left-4 bg-skuul-surface2 px-2 py-0.5 rounded text-xs text-skuul-accent border border-white/10 z-10">
              {layer.label}
            </div>
            <div className="h-48 bg-white/5 p-8 flex items-center justify-center">
              {layer.content}
            </div>
          </motion.div>
        )
      })}
      <div className="h-200" />
    </motion.div>
  )
}
