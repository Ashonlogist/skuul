import { useRef, useCallback } from 'react'
import { motion, useMotionValue, useSpring, useTransform } from 'framer-motion'

interface MagneticButtonProps {
  children: React.ReactNode
  variant?: 'primary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
  full?: boolean
  className?: string
  disabled?: boolean
  onClick?: () => void
  type?: 'button' | 'submit' | 'reset'
}

export function MagneticButton({
  children,
  variant = 'primary',
  size = 'md',
  full = false,
  className = '',
  disabled = false,
  onClick,
  type = 'button',
}: MagneticButtonProps) {
  const ref = useRef<HTMLButtonElement>(null)
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const xSpring = useSpring(x, { stiffness: 150, damping: 20 })
  const ySpring = useSpring(y, { stiffness: 150, damping: 20 })

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      const { clientX, clientY } = e
      const { left, top, width, height } = e.currentTarget.getBoundingClientRect()
      x.set(((clientX - left) / width - 0.5) * 20)
      y.set(((clientY - top) / height - 0.5) * 20)
    },
    [x, y]
  )

  const handleMouseLeave = useCallback(() => {
    x.set(0)
    y.set(0)
  }, [x, y])

  const labelOffsetX = useTransform(xSpring, (v: number) => v * 0.6)
  const labelOffsetY = useTransform(ySpring, (v: number) => v * 0.6)

  const variants = {
    primary: 'bg-skuul-primary text-white shadow-[0_0_0_0_hsl(var(--skuul-primary)/0)] hover:shadow-glow',
    ghost: 'bg-white/5 text-white hover:bg-white/10',
    danger: 'bg-red-500/90 text-white hover:bg-red-500',
  }

  const sizes = {
    sm: 'px-4 py-2 text-sm',
    md: 'px-6 py-3 text-base',
    lg: 'px-8 py-4 text-lg',
  }

  return (
    <motion.button
      ref={ref}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      onClick={onClick}
      disabled={disabled}
      type={type}
      style={{
        x: xSpring,
        y: ySpring,
      } as any}
      className={`relative inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-300 w-${full ? 'full' : 'auto'} ${
        variants[variant]
      } ${sizes[size]} ${className} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <motion.span
        style={{ x: labelOffsetX, y: labelOffsetY } as any}
        className="transition-transform duration-75 ease-out"
      >
        {children}
      </motion.span>
    </motion.button>
  )
}
