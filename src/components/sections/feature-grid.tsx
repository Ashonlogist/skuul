import { motion } from 'framer-motion'
import { Sparkles, Play, Users, GraduationCap, ShieldCheck, Gamepad2 } from 'lucide-react'
import { CardLift } from '../ui/card-lift'

const FEATURES = [
  {
    title: 'Live Classrooms',
    icon: Play,
    desc: 'Attend live-streamed lessons with real-time whiteboard and chat.',
  },
  {
    title: 'Creator Economy',
    icon: Sparkles,
    desc: 'Teach what you know, sell notes, and earn from the creator pool.',
  },
  {
    title: 'Clubs & Schools',
    icon: Users,
    desc: 'Join or start a school club. Build community around your subjects.',
  },
  {
    title: 'BECE → WASSCE Prep',
    icon: GraduationCap,
    desc: 'Past questions, timed tests, and grade tracking for Ghana exams.',
  },
  {
    title: 'Safe Deletes',
    icon: ShieldCheck,
    desc: 'Hold-to-confirm deletes so you never lose work by accident.',
  },
  {
    title: 'Rewards & Leaderboards',
    icon: Gamepad2,
    desc: 'Earn points, climb leaderboards, and unlock Skuul Plus perks.',
  },
]

export function FeatureGrid() {
  return (
    <section className="py-20 relative overflow-hidden">
      <div className="container">
        <div className="text-center mb-16">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-3xl font-display font-bold text-skuul-white mb-4"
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
          {FEATURES.map((feature) => (
            <CardLift key={feature.title} className="p-6 group">
              <motion.div
                whileHover={{ scale: 1.1 }}
                className="w-12 h-12 rounded-xl bg-skuul-primary/10 flex items-center justify-center text-skuul-accent mb-4 group-hover:scale-110 transition-transform"
              >
                <feature.icon className="w-6 h-6" />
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
            </CardLift>
          ))}
        </div>
      </div>
    </section>
  )
}
