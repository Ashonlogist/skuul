import { useState } from 'react'
import { motion } from 'framer-motion'

interface CarouselItem {
  id: string
  title: string
  subtitle: string
  color: string
}

interface CarouselDepthProps {
  items: CarouselItem[]
  className?: string
}

export function CarouselDepth({ items, className }: CarouselDepthProps) {
  const [centerIndex, setCenterIndex] = useState(1)

  return (
    <div className={`relative h-64 ${className ?? ''}`}>
      {items.map((item, i) => {
        const isCenter = i === centerIndex
        const offset = i - centerIndex
        const scale = isCenter ? 1 : 0.75
        const opacity = isCenter ? 1 : 0.5
        const blur = isCenter ? 0 : 8
        const x = offset * -120
        const zIndex = items.length - Math.abs(offset)

        return (
          <motion.div
            key={item.id}
            whileHover={{ scale: 1.05 }}
            onTap={() => setCenterIndex(i)}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 cursor-pointer transition-all duration-500"
            animate={{
              x,
              scale,
              opacity,
              filter: `blur(${blur}px)`,
            }}
            transition={{ type: 'spring', stiffness: 300, damping: 25, delay: Math.abs(offset) * 0.05 }}
            style={{ zIndex }}
          >
            <div className="w-48 h-40 rounded-2xl overflow-hidden shadow-xl border border-white/10">
              <div className="h-full bg-gradient-to-b from-white/10 via-white/5 to-transparent p-6 flex flex-col justify-between">
                <div>
                  <div className={`text-skuul-white font-bold text-lg ${item.color}`}>{item.title}</div>
                  <div className="text-white/50 text-sm mt-1">{item.subtitle}</div>
                </div>
                <div className={`w-12 h-12 rounded-full mt-4 ${item.color}`} />
              </div>
            </div>
          </motion.div>
        )
      })}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
        {items.map((_, i) => (
          <motion.div
            key={i}
            whileHover={{ scale: 1.5 }}
            animate={{ scale: centerIndex === i ? 1.2 : 1 }}
            transition={{ type: 'spring', stiffness: 400, damping: 20 }}
            className={`w-2 h-2 rounded-full ${centerIndex === i ? 'bg-skuul-accent' : 'bg-white/30'}`} />
        ))}
      </div>
    </div>
  )
}
