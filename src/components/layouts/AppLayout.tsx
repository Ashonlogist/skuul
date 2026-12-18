import { Link, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Home, BookOpen, Play, Gamepad2, Users, Sparkles, Moon, Sun } from 'lucide-react'
import { ThemeToggle } from '../ui/theme-toggle'

const NAV = [
  { path: '/', label: 'Home', icon: Home },
  { path: '/courses', label: 'Courses', icon: BookOpen },
  { path: '/reels', label: 'Reels', icon: Play },
  { path: '/clubs', label: 'Clubs', icon: Users },
]

export function AppLayout({ children }: { children: React.ReactNode }) {
  const location = useLocation()

  return (
    <div className="min-h-screen flex flex-col relative overflow-x-hidden">
      <header className="fixed top-0 left-0 right-0 z-50 bg-skuul-surface/80 backdrop-blur border-b border-white/10">
        <div className="container flex items-center justify-between h-16 px-4">
          <div className="flex items-center gap-8">
            <Link to="/" className="flex items-center gap-2 font-bold text-xl tracking-tight">
              <div className="w-7 h-7 rounded-lg bg-skuul-primary flex items-center justify-center shadow-[0_0_20px_rgba(26,79,138,0.4)]">
                <Sparkles className="w-4 h-4 text-white" />
              </div>
              <span className="font-bold">Skuul</span>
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
            <ThemeToggle />
          </div>
        </div>
      </header>

      <main className="pt-16 pb-12 relative z-10 min-h-[calc(100vh-4rem)]">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className={location.pathname === '/' ? 'min-h-screen' : 'min-h-[calc(100vh-4rem)]'}
        >
          {children}
        </motion.div>
      </main>
    </div>
  )
}
