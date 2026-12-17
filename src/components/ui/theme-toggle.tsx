import { useState, useCallback, useEffect } from 'react'
import { Sun, Moon } from 'lucide-react'
import { motion } from 'framer-motion'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [isDark, setIsDark] = useState(true)
  const [inkActive, setInkActive] = useState(false)
  const [mounted, setMounted] = useState(false)

  const toggle = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev
      if (next) {
        document.documentElement.classList.remove('dark')
        localStorage.setItem('skuul.theme', 'light')
      } else {
        document.documentElement.classList.add('dark')
        localStorage.setItem('skuul.theme', 'dark')
      }
      setInkActive(true)
      setTimeout(() => setInkActive(false), 700)
      return next
    })
  }, [])

  useEffect(() => {
    setMounted(true)
    const saved = localStorage.getItem('skuul.theme')
    const isDarkMode = saved === null ? true : saved === 'dark'
    setIsDark(isDarkMode)
    if (isDarkMode) {
      document.documentElement.classList.add('dark')
    } else {
      document.documentElement.classList.remove('dark')
    }
  }, [])

  if (!mounted) return null

  return (
    <button
      onClick={toggle}
      className={`relative w-10 h-10 rounded-full bg-skuul-surface2 border border-white/10 flex items-center justify-center overflow-hidden group ${className}`}
    >
      <motion.div
        initial={{ scale: 0 }}
        animate={inkActive ? { scale: 1 } : { scale: 0 }}
        exit={{ scale: 0 }}
        transition={inkActive ? { type: 'spring', stiffness: 400, damping: 30 } : { duration: 0.2 }}
        className="absolute inset-0 bg-white/10 rounded-full opacity-0"
      />

      <div className="relative z-10 flex items-center justify-center w-full h-full transition-colors duration-300">
        {isDark ? (
          <Moon className="w-5 h-5 text-white/90" />
        ) : (
          <Sun className="w-5 h-5 text-skuul-primary" />
        )}
      </div>

      <motion.div
        whileTap={{ scaleX: 1.3, scaleY: 0.7 }}
        transition={{ type: 'spring', stiffness: 500, damping: 25 }}
        className="absolute inset-0 bg-white/5 rounded-full"
      />
    </button>
  )
}
