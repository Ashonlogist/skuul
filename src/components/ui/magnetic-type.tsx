import { useRef, useEffect, useState } from 'react'
import { motion } from 'framer-motion'

interface MagneticTypeProps {
  children: string
  className?: string
}

export function MagneticType({ children, className }: MagneticTypeProps) {
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null)
  const containerRef = useRef<HTMLSpanElement>(null)

  const handleMouseMove = (e: MouseEvent) => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top })
  }

  useEffect(() => {
    window.addEventListener('mousemove', handleMouseMove)
    return () => window.removeEventListener('mousemove', handleMouseMove)
  }, [])

  const letters = children.split('').map((char, i) => {
    const angle = mousePos
      ? Math.atan2(mousePos.y - i * 0 - 10, mousePos.x - i * 12 - 10)
      : 0
    const dist = mousePos
      ? Math.sqrt(
          Math.pow(mousePos.x - i * 12 - 10, 2) + Math.pow(mousePos.y - 10, 2)
        )
      : 999
    const push = mousePos && dist < 120 ? (120 - dist) / 120 : 0

    return (
      <motion.span
        key={i}
        className="inline-block"
        style={{
          display: 'inline-block',
          marginRight: 2,
          transform: `translateX(${Math.cos(angle) * push * 12}px) translateY(${Math.sin(angle) * push * 12}px)`,
          transition: 'transform 0.15s cubic-bezier(0.23, 1, 0.32, 1)',
          color: mousePos && dist < 120 ? 'hsl(var(--skuul-accent))' : 'inherit',
        }}
      >
        {char}
      </motion.span>
    )
  })

  return (
    <span ref={containerRef} className={`inline-block ${className ?? ''}`}>
      {letters}
    </span>
  )
}
