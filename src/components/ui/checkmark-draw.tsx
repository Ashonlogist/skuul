import { motion } from 'framer-motion'

interface CheckmarkDrawProps {
  checked?: boolean
  size?: number
  className?: string
}

export function CheckmarkDraw({ checked = false, size = 24, className }: CheckmarkDrawProps) {
  return (
    <motion.svg
      className={`relative ${className ?? ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      animate={{
        rotate: checked ? [0, 360] : 0,
      }}
      transition={{ duration: 0.5 }}
    >
      <circle cx="12" cy="12" r="10" className="text-skuul-accent" />
      {checked ? (
        <motion.path
          d="M9 12l2 2l4-4"
          className="text-white"
          initial={{ pathLength: 0 } as any}
          animate={{ pathLength: 1 } as any}
          transition={{ duration: 0.5, ease: 'ease-out' }}
        />
      ) : null}
    </motion.svg>
  )
}
