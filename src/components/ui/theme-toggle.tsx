import { useState, useCallback, useEffect } from 'react'
import { Sun, Moon } from 'lucide-react'

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [isDark, setIsDark] = useState(true)

  const toggle = useCallback(() => {
    const next = !isDark
    setIsDark(next)
    if (next) {
      document.documentElement.classList.add('dark')
      localStorage.setItem('skuul.theme', 'dark')
    } else {
      document.documentElement.classList.remove('dark')
      localStorage.setItem('skuul.theme', 'light')
    }
  }, [isDark])

  useEffect(() => {
    const saved = localStorage.getItem('skuul.theme')
    if (saved === 'light') {
      setIsDark(false)
      document.documentElement.classList.remove('dark')
    } else {
      setIsDark(true)
      document.documentElement.classList.add('dark')
    }
  }, [])

  return (
    <button
      onClick={toggle}
      className={`relative w-10 h-10 rounded-full bg-skuul-surface2 border border-white/10 flex items-center justify-center overflow-hidden group ${className}`}
    >
      <div className="relative z-10 flex items-center justify-center w-full h-full transition-colors duration-300">
        {isDark ? (
          <Moon className="w-5 h-5 text-white/90" />
        ) : (
          <Sun className="w-5 h-5 text-skuul-primary" />
        )}
      </div>
    </button>
  )
}
