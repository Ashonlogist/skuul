import { motion } from 'framer-motion'
import { Play, ArrowRight, Sparkles } from 'lucide-react'
import { MagneticButton } from '../components/ui/magnetic-button'

export function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <LandingHero />
      <FeatureGrid />
    </div>
  )
}

function LandingHero() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative min-h-[70vh] flex items-center justify-center overflow-hidden"
    >
      <div className="absolute inset-0 overflow-hidden">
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
          className="text-5xl md:text-7xl font-bold text-skuul-white leading-tight mb-6 text-balance"
        >
          <span className="block">Students teach,</span>
          <span className="block text-transparent bg-clip-text bg-gradient-to-r from-skuul-accent to-skuul-primary">
            students learn.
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

function FeatureGrid() {
  const features = [
    { title: 'Live Classrooms', desc: 'Attend live-streamed lessons with real-time whiteboard and chat.', color: 'bg-skuul-primary' },
    { title: 'Creator Economy', desc: 'Teach what you know, sell notes, and earn from the creator pool.', color: 'bg-skuul-accent/20' },
    { title: 'Clubs & Schools', desc: 'Join or start a school club. Build community around your subjects.', color: 'bg-white/10' },
    { title: 'BECE → WASSCE Prep', desc: 'Past questions, timed tests, and grade tracking for Ghana exams.', color: 'bg-skuul-primary' },
  ]

  return (
    <section className="py-20 relative overflow-hidden">
      <div className="container">
        <div className="text-center mb-16">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl font-bold text-skuul-white mb-4"
          >
            Built for skuuldents
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-white/60 max-w-2xl mx-auto"
          >
            Everything you need to learn, teach, and earn — in one place.
          </motion.p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {features.map((feature) => (
            <motion.div
              key={feature.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              className="card p-6 group"
            >
              <motion.div
                whileHover={{ scale: 1.05 }}
                className="w-12 h-12 rounded-xl bg-skuul-primary/10 flex items-center justify-center text-skuul-accent mb-4"
              >
                <span className="w-6 h-6" />
              </motion.div>
              <motion.h3
                whileHover={{ y: -2 }}
                className="text-lg font-bold text-skuul-white mb-2"
              >
                {feature.title}
              </motion.h3>
              <motion.p
                whileHover={{ y: -2 }}
                className="text-white/50 text-sm leading-relaxed"
              >
                {feature.desc}
              </motion.p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
