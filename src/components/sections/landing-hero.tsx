import { motion } from 'framer-motion'
import { Play, ArrowRight, Sparkles } from 'lucide-react'
import { ScrambleText } from '../ui/scramble-text'
import { MagneticButton } from '../ui/magnetic-button'

export function LandingHero() {

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className="relative min-h-[70vh] flex items-center justify-center overflow-hidden"
    >
      {/* Background glow orbs */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-skuul-primary/20 blur-[120px] rounded-full" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-skuul-accent/20 blur-[120px] rounded-full" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-white/5 blur-[80px] rounded-full" />
      </div>

      <div className="relative z-10 w-full max-w-4xl px-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
          className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-white/10 mb-6"
        >
          <span className="w-2 h-2 rounded-full bg-skuul-accent animate-pulse" />
          <span className="text-xs font-semibold text-white/60 uppercase tracking-wider">Ghanaian e-learning</span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.6 }}
          className="text-5xl md:text-7xl font-display font-bold text-skuul-white leading-tight mb-6 text-balance"
        >
          <span className="block">
            <ScrambleText text="Students teach," className="block" />
          </span>
          <span className="block text-transparent bg-clip-text bg-gradient-to-r from-skuul-accent to-skuul-primary">
            <ScrambleText text="students learn." className="block" />
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35, duration: 0.5 }}
          className="text-lg text-white/60 max-w-2xl mx-auto mb-10 leading-relaxed"
        >
          A mobile-first, low-bandwidth platform where learners become creators.
          Enroll, teach, stream, and get paid — built for BECE → WASSCE → university.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5, duration: 0.5 }}
          className="flex flex-col sm:flex-row items-center justify-center gap-4"
        >
          <MagneticButton size="lg" variant="primary" className="w-full sm:w-auto">
            <ArrowRight className="w-5 h-5 mr-2" /> Get started
          </MagneticButton>
          <MagneticButton size="lg" variant="ghost" className="w-full sm:w-auto">
            <Play className="w-5 h-5 mr-2" /> Watch demo
          </MagneticButton>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7, duration: 0.5 }}
          className="mt-8 flex items-center justify-center gap-6 opacity-60"
        >
          <div className="flex items-center gap-2 text-xs text-white/50">
            <Sparkles className="w-4 h-4" />
            <span>50k+ skuuldents learning</span>
          </div>
          <div className="w-px h-4 bg-white/20" />
          <div className="flex items-center gap-2 text-xs text-white/50">
            <Sparkles className="w-4 h-4" />
            <span>2k+ classrooms live</span>
          </div>
          <div className="w-px h-4 bg-white/20" />
          <div className="flex items-center gap-2 text-xs text-white/50">
            <Sparkles className="w-4 h-4" />
            <span>GHS 2M+ creator payouts</span>
          </div>
        </motion.div>
      </div>
    </motion.div>
  )
}
