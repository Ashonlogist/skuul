import { motion } from 'framer-motion'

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
  const variants = {
    primary: 'bg-skuul-primary text-white hover:bg-skuul-primary/90 shadow-[0_0_20px_rgba(26,79,138,0.4)]',
    ghost: 'bg-white/5 text-white hover:bg-white/10',
    danger: 'bg-red-500/90 text-white hover:bg-red-600',
  }

  const sizes = {
    sm: 'px-4 py-2 text-sm',
    md: 'px-6 py-3 text-base',
    lg: 'px-8 py-4 text-lg',
  }

  return (
    <motion.button
      onClick={onClick}
      disabled={disabled}
      type={type}
      whileTap={{ scale: 0.95 }}
      className={`relative inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-all duration-300 w-${full ? 'full' : 'auto'} ${variants[variant]} ${sizes[size]} ${className} ${disabled ? 'opacity-50 cursor-not-allowed' : ''}`}
    >
      <motion.span
        className="transition-transform duration-75 ease-out"
      >
        {children}
      </motion.span>
    </motion.button>
  )
}
