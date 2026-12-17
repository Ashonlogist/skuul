import { useRef, useState, useEffect } from 'react'
import { motion } from 'framer-motion'

interface GravityHeadlineProps {
  text: string
  className?: string
}

export function GravityHeadline({ text, className }: GravityHeadlineProps) {
  const containerRef = useRef<HTMLSpanElement>(null)
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const handleMove = (e: MouseEvent) => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top })
    }
    window.addEventListener('mousemove', handleMove)
    return () => window.removeEventListener('mousemove', handleMove)
  }, [])

  const letters = text.split('').map((char, i) => {
    const baseY = Math.sin(i * 0.8 + Date.now() / 1000) * 4
    const push = mousePos ? Math.max(0, 100 - Math.abs(mousePos.x - i * 18)) / 100 : 0
    const fall = mousePos ? -push * 40 : baseY
    const rotate = mousePos ? push * 15 : 0

    return (
      <motion.span
        key={i}
        className="inline-block"
        style={{
          display: 'inline-block',
          marginRight: 2,
          transform: `translateY(${fall}px) rotate(${rotate}deg)`,
          transition: 'transform 0.1s linear',
          color: push > 0.5 ? 'hsl(var(--skuul-accent))' : 'inherit',
        }}
      >
        {char}
      </motion.span>
    )
  })

  return (
    <span ref={containerRef} className={`inline-block font-bold ${className ?? ''}`}>
      {letters}
    </span>
  )
}
