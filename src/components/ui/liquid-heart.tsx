import { useState } from 'react'
import { motion } from 'framer-motion'
import { Heart } from 'lucide-react'

interface LiquidHeartProps {
  className?: string
}

export function LiquidHeart({ className }: LiquidHeartProps) {
  const [liked, setLiked] = useState(false)
  const [slosh, setSlosh] = useState(0)

  const handleClick = () => {
    setSlosh(1)
    setTimeout(() => setSlosh(0), 600)
    setLiked((prev) => !prev)
  }

  return (
    <motion.button
      whileTap={{ scale: 0.85 }}
      onClick={handleClick}
      className={`relative inline-flex items-center justify-center w-12 h-12 rounded-full bg-white/5 border border-white/10 transition-all ${className ?? ''}`}
    >
      {/* Liquid slosh effect */}
      <motion.div
        animate={{ scale: slosh }}
        transition={{ type: 'spring', stiffness: 400, damping: 20 }}
        className="absolute inset-0 bg-skuul-accent/20 rounded-full blur-md"
      />
      <motion.div
        animate={{
          scale: liked ? 1.2 : 1,
          rotate: liked ? [0, 10, -10, 0] : 0,
        }}
        transition={{ type: 'spring', stiffness: 400, damping: 15 }}
        className={`relative z-10 w-6 h-6 transition-colors duration-300 ${liked ? 'text-red-500' : 'text-white/50'}`}
      >
        <Heart className="w-full h-full" />
      </motion.div>
    </motion.button>
  )
}
