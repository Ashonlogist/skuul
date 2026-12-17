import { useState, useRef, useCallback } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { MoreHorizontal } from 'lucide-react'

interface MenuItem {
  label: string
  onClick: () => void
  icon?: React.ReactNode
}

interface OriginAwareMenuProps {
  items: MenuItem[]
  className?: string
}

export function OriginAwareMenu({ items, className }: OriginAwareMenuProps) {
  const [open, setOpen] = useState(false)
  const [origin, setOrigin] = useState({ x: 0, y: 0 })
  const buttonRef = useRef<HTMLButtonElement>(null)
  const menuRef = useRef<HTMLDivElement>(null)

  const openMenu = useCallback(
    (_: React.MouseEvent) => {
      const btnRect = buttonRef.current!.getBoundingClientRect()
      setOrigin({ x: btnRect.left + btnRect.width / 2, y: btnRect.top + btnRect.height / 2 })
      setOpen(true)
    },
    []
  )

  const closeMenu = useCallback(() => setOpen(false), [])

  const menuX = open ? 0 : -50
  const menuY = open ? 0 : -50

  return (
    <div className="relative inline-block" ref={buttonRef as any}>
      <button
        ref={buttonRef}
        onClick={openMenu}
        className="relative w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-colors"
      >
        <MoreHorizontal className="w-5 h-5 text-white/80" />
      </button>

      <motion.div
        ref={menuRef}
        initial={{ scale: 0, opacity: 0 }}
        animate={{
          scale: open ? 1 : 0,
          opacity: open ? 1 : 0,
          x: menuX,
          y: menuY,
        }}
        transition={{
          type: 'spring',
          stiffness: 400,
          damping: 25,
        }}
        style={{ transformOrigin: `${origin.x}px ${origin.y}px` } as any}
        className={`absolute top-0 left-0 w-48 bg-skuul-surface2 border border-white/10 rounded-xl shadow-card-lift overflow-hidden ${className ?? ''}`}
      >
        <AnimatePresence>
          {open &&
            items.map((item, i) => (
              <motion.div
                key={item.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05, duration: 0.2 }}
                onClick={() => {
                  item.onClick()
                  closeMenu()
                }}
                whileHover={{ backgroundColor: 'rgba(255,255,255,0.05)' }}
                className="flex items-center gap-3 px-4 py-3 text-skuul-white text-sm border-b border-white/5 last:border-0 cursor-pointer"
              >
                {item.icon && <span className="w-4 h-4 text-skuul-accent">{item.icon}</span>}
                {item.label}
              </motion.div>
            ))}
        </AnimatePresence>
      </motion.div>
    </div>
  )
}
