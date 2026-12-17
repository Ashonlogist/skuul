import { useState, useRef, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, X } from 'lucide-react'

export function SearchExpand() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus()
    }
  }, [open])

  return (
    <div className="relative group">
      <button
        onClick={() => setOpen(true)}
        className="relative w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10 transition-all"
      >
        <Search className="w-5 h-5 text-white/80" />
        {open && <X className="absolute -right-2 -top-2 w-4 h-4 text-skuul-accent" />}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: 240, opacity: 1 }}
            exit={{ width: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
            className="absolute left-0 top-full mt-2 w-64 bg-skuul-surface2 border border-white/10 rounded-xl shadow-card overflow-hidden"
          >
            <input
              ref={inputRef}
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Skuul…"
              className="w-full bg-transparent border-b border-white/10 px-4 py-3 text-skuul-white placeholder-white/40 focus:outline-none focus:border-skuul-accent"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
