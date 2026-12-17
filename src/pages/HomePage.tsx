import { useState } from 'react'
import { motion } from 'framer-motion'
import { Sparkles, Bell, GraduationCap } from 'lucide-react'
import { AvatarFanout } from '../components/ui/avatar-fanout'
import { Odometer } from '../components/ui/odometer'
import { SwipeActions } from '../components/ui/swipe-actions'
import { DeleteCollapse } from '../components/ui/delete-collapse'
import { HoldToConfirm } from '../components/ui/hold-to-confirm'
import { TapPillGlide } from '../components/ui/tap-pill-glide'
import { ButtonToProgress } from '../components/ui/button-to-progress'
import { CheckmarkDraw } from '../components/ui/checkmark-draw'
import { CarouselDepth } from '../components/ui/carousel-depth'
import { LiquidHeart } from '../components/ui/liquid-heart'
import { SearchExpand } from '../components/ui/search-expand'

const dummyAvatars = [
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Felix',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Sarah',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Kwame',
  'https://api.dicebear.com/7.x/avataaars/svg?seed=Ama',
]

const rows = [
  { id: '1', title: 'Mathematics 101', meta: 'Algebra • JHS 2' },
  { id: '2', title: 'Integrated Science', meta: 'Physics • JHS 2' },
  { id: '3', title: 'English Language', meta: 'Essay Writing • SHS 1' },
  { id: '4', title: 'Social Studies', meta: 'Civics • JHS 3' },
]

const STATS = [
  { num: 4, label: 'Lessons' },
  { num: 12, label: 'Completed' },
  { num: 89, label: 'Points' },
  { num: 3, label: 'Badges' },
]

export function HomePage() {
  const [checked, setChecked] = useState(false)

  return (
    <div className="min-h-screen py-24 px-4">
      <div className="container">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 mb-10">
          <div>
            <motion.h1
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              className="text-3xl font-display font-bold text-skuul-white"
            >
              Good morning, <span className="text-skuul-accent">skuuldent.</span>
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 }}
              className="text-white/60 mt-1"
            >
              You have <span className="text-skuul-white font-medium">3</span> new notifications.
            </motion.p>
          </div>
          <div className="flex items-center gap-4">
            <SearchExpand />
            <button className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center relative">
              <Bell className="w-5 h-5 text-white/80" />
              <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-red-500 border-2 border-skuul-surface2" />
            </button>
            <AvatarFanout srcs={dummyAvatars} />
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-10">
          {STATS.map((stat, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08, duration: 0.4 }}
              className="bg-skuul-surface2 border border-white/10 rounded-xl p-5"
            >
              <div className="flex items-center justify-between mb-2">
                <div className="w-8 h-8 rounded-lg bg-skuul-primary/20 flex items-center justify-center text-skuul-primary">
                  <Sparkles className="w-4 h-4" />
                </div>
                <CheckmarkDraw checked={true} size={14} />
              </div>
              <Odometer value={stat.num} className="text-2xl font-mono font-bold text-skuul-white" />
              <p className="text-xs text-white/50 mt-1 uppercase tracking-wider">{stat.label}</p>
            </motion.div>
          ))}
        </div>

        {/* Carousel */}
        <div className="mb-10">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-xl font-bold text-skuul-white mb-4"
          >
            Featured classrooms
          </motion.h2>
          <CarouselDepth
            items={[
              { id: 'c1', title: 'Math 101', subtitle: 'JHS Algebra', color: 'bg-skuul-primary' },
              { id: 'c2', title: 'Science', subtitle: 'Integrated Science', color: 'bg-skuul-accent/20' },
              { id: 'c3', title: 'English', subtitle: 'Language Arts', color: 'bg-white/10' },
            ]}
          />
        </div>

        {/* Swipe actions list */}
        <div className="mb-10">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-xl font-bold text-skuul-white mb-4"
          >
            My courses
          </motion.h2>
          <div className="space-y-3">
            {rows.map((row) => (
              <SwipeActions key={row.id} actions={<DeleteCollapse items={[row]} />}>
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-skuul-surface border border-white/10 flex items-center justify-center">
                    <GraduationCap className="w-5 h-5 text-skuul-accent" />
                  </div>
                  <div>
                    <div className="text-skuul-white font-medium">{row.title}</div>
                    <div className="text-xs text-white/50">{row.meta}</div>
                  </div>
                  <LiquidHeart />
                </div>
              </SwipeActions>
            ))}
          </div>
        </div>

        {/* Interactive demo section */}
        <div className="mb-10 rounded-2xl bg-skuul-surface2 border border-white/10 p-8">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-xl font-bold text-skuul-white mb-6"
          >
            Try the interactions
          </motion.h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <TapPillGlide label="Glide pill" onTap={() => {}} />
            <ButtonToProgress label="Save progress" onClick={() => setChecked((c) => !c)} />
            <HoldToConfirm onConfirm={() => alert('Confirmed!')} />
          </div>
          <div className="mt-6 flex items-center gap-2">
            <CheckmarkDraw checked={checked} size={20} />
            <span className="text-white/70 text-sm">{checked ? 'Action confirmed' : 'Ready to act'}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-16 pt-8 border-t border-white/10 flex flex-col md:flex-row justify-between items-center">
          <div className="text-white/50 text-sm">Skuul — students teach, students learn.</div>
          <div className="flex gap-4 mt-4 md:mt-0">
            <a href="#" className="text-white/50 hover:text-skuul-accent transition-colors">Privacy</a>
            <a href="#" className="text-white/50 hover:text-skuul-accent transition-colors">Terms</a>
            <a href="#" className="text-white/50 hover:text-skuul-accent transition-colors">Support</a>
          </div>
        </div>
      </div>
    </div>
  )
}
