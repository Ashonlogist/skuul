import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Trash2 } from 'lucide-react'

interface RowItem {
  id: string
  title: string
  meta: string
}

interface DeleteCollapseProps {
  items: RowItem[]
  className?: string
}

export function DeleteCollapse({ items, className }: DeleteCollapseProps) {
  const [deleting, setDeleting] = useState<string | null>(null)

  const handleDelete = (id: string) => {
    setDeleting(id)
    setTimeout(() => {
      setDeleting(null)
    }, 400)
  }

  return (
    <div className={`space-y-2 ${className ?? ''}`}>
      {items.map((item) => {
        const isDeleting = deleting === item.id
        return (
          <AnimatePresence mode="wait">
            <motion.div
              key={item.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{
                opacity: 0,
                height: 0,
                scale: 0.95,
                filter: 'blur(10px)',
              }}
              transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
              style={{ height: isDeleting ? 0 : 'auto' }}
              className="bg-skuul-surface2 border border-white/10 rounded-xl p-4 flex items-center justify-between relative overflow-hidden"
            >
              {/* Delete collapse overlay */}
              {isDeleting && (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: '100%' }}
                  exit={{ width: 0 }}
                  transition={{ duration: 0.3 }}
                  className="absolute top-0 left-0 h-full bg-skuul-accent/20 z-0"
                />
              )}
              <div className="relative z-10 flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-skuul-surface border border-white/10 flex items-center justify-center">
                  <div className="w-4 h-4 rounded-full bg-skuul-accent" />
                </div>
                <div>
                  <div className="text-skuul-white font-medium">{item.title}</div>
                  <div className="text-xs text-white/50">{item.meta}</div>
                </div>
              </div>
              <motion.button
                whileHover={{ scale: 1.1 }}
                onClick={() => handleDelete(item.id)}
                className="relative z-10 p-2 text-white/50 hover:text-red-400 transition-colors"
              >
                <Trash2 className="w-5 h-5" />
              </motion.button>
            </motion.div>
          </AnimatePresence>
        )
      })}
    </div>
  )
}
