import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'

interface OdometerProps {
  value: number | string
  className?: string
}

const DIGITS = '0123456789'

export function Odometer({ value, className }: OdometerProps) {
  const str = String(value)
  const digitRefs = useRef<Array<HTMLDivElement | null>>([])
  return (
    <span className={`inline-flex items-center gap-0.5 ${className ?? ''}`} style={{ fontVariationSettings: `'wght' 700` }}>
      {str.split('').map((ch, i) => {
        if (!DIGITS.includes(ch)) {
          return (
            <span key={i} className="text-skuul-accent font-mono tabular-nums">
              {ch}
            </span>
          )
        }
        return (
          <motion.div
            key={i}
            className="text-skuul-white font-mono tabular-nums text-xl"
            ref={(el) => {
              ;(digitRefs as any)[i] = el
            }}
            style={{ minWidth: '0.75rem', display: 'inline-block' }}
            animate={{ y: [20, 0] }}
            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
          >
            {ch}
          </motion.div>
        )
      })}
    </span>
  )
}

/* Rolling digit variant for value changes */
export function RollingOdometer({ value }: { value: number | string }) {
  const str = String(value)
  const [digits, setDigits] = useState<string[]>(str.split(''))

  useEffect(() => {
    const newStr = String(value)
    if (newStr === str) return
    setDigits(newStr.split(''))
  }, [value, str])

  return (
    <span className="inline-flex items-center gap-0.5 font-mono tabular-nums text-skuul-white">
      {digits.map((ch, i) => (
        <motion.div
          key={i}
          className="text-xl"
          style={{ minWidth: '0.75rem', display: 'inline-block' }}
          initial={{ y: 20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -20, opacity: 0 }}
          transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
        >
          {ch}
        </motion.div>
      ))}
    </span>
  )
}
