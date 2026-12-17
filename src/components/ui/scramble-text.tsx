import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

const CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*'

interface ScrambleTextProps {
  text: string
  className?: string
  speed?: number
}

export function ScrambleText({ text, className, speed = 40 }: ScrambleTextProps) {
  const [display, setDisplay] = useState(text)
  const timer = useRef<number | null>(null)

  useEffect(() => {
    if (timer.current) clearInterval(timer.current)

    const chars = text.split('')
    const target = [...chars]
    let current = display.split('')

    let iteration = 0
    const totalSteps = 10

    timer.current = window.setInterval(() => {
      iteration++
      const next = [...current]

      for (let i = 0; i < chars.length; i++) {
        if (next[i] !== target[i]) {
          const progress = iteration / totalSteps
          if (progress > i / chars.length) {
            next[i] = target[i]
          } else {
            next[i] = CHARSET[Math.floor(Math.random() * CHARSET.length)]
          }
        }
      }

      setDisplay(next.join(''))

      if (next.join('') === target.join('') || iteration >= totalSteps * chars.length) {
        setDisplay(target.join(''))
        if (timer.current) clearInterval(timer.current)
        timer.current = null
      }
    }, speed)

    return () => {
      if (timer.current) clearInterval(timer.current)
    }
  }, [text, speed, display])

  return (
    <motion.span
      className={className}
      initial={{ y: 10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
    >
      {display}
    </motion.span>
  )
}
