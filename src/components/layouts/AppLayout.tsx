import { Link, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Home, Play, BookOpen, GraduationCap, Users, Gamepad2, Sparkles } from 'lucide-react'
import { ThemeToggle } from '../ui/theme-toggle'
import { SearchExpand } from '../ui/search-expand'

const NAV = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/courses', label: 'Courses', icon: BookOpen },
  { path: '/classrooms', label: 'Classrooms', icon: Play },
  { path: '/reels', label: 'Reels', icon: Gamepad2 },
  { path: '/schools', label: 'Schools', icon: GraduationCap },
  { path: '/clubs', label: 'Clubs', icon: Users },
]

export function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation()

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden">
      {/* Top nav */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-skuul-surface/80 backdrop-blur border-b border-white/10">
        <div className="container flex items-center justify-between h-16 px-4">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2 font-bold text-xl tracking-tight">
              <div className="w-7 h-7 rounded-lg bg-skuul-primary flex items-center justify-center shadow-glow">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="font-display">Skuul</span>
            </Link>
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-white/70">
              {NAV.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-full transition-colors ${
                    location.pathname === item.path ? 'bg-white/10 text-white' : 'hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <item.icon className="w-4 h-4" />
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-4">
            <SearchExpand />
            <button className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center hover:bg-white/10">
              <img src="/placeholder-avatar.svg" alt="" className="w-full h-full rounded-full object-cover" />
            </button>
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="pt-16 pb-12 relative z-10">
        <AnimatePresence mode="wait">
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
            className="min-h-[calc(100vh-4rem)]"
          >
            {children}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  )
}
