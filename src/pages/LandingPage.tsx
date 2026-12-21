import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  BookOpen,
  ClipboardCheck,
  PlayCircle,
  Radio,
  ShoppingBag,
  Users,
  Wallet,
  WifiOff,
  GraduationCap,
} from 'lucide-react'
import { BrandLogo, Button, Badge, ThemeToggle } from '../components/ui'
import { useAuth } from '../context/AuthContext'

const FEATURES = [
  {
    icon: Radio,
    title: 'Live Classrooms',
    desc: 'Host or attend public and paid classrooms with real-time whiteboard snapshots and transcripts.',
    to: '/classrooms',
  },
  {
    icon: BookOpen,
    title: 'Structured Courses',
    desc: 'Markdown lessons, low-bandwidth video support, syllabus modules, and persistent progress tracking.',
    to: '/courses',
  },
  {
    icon: PlayCircle,
    title: 'Educational Reels',
    desc: 'Short, focused micro-lessons built for mobile study sessions with comments and creator follows.',
    to: '/reels',
  },
  {
    icon: ClipboardCheck,
    title: 'Exams & Past Questions',
    desc: 'Timed BECE, WASSCE, and university tests with auto-grading, answer keys, and attempt history.',
    to: '/tests',
  },
  {
    icon: Users,
    title: 'Schools & Clubs',
    desc: 'Directory of schools with verified badges, join applications, claim workflows, and student clubs.',
    to: '/schools',
  },
  {
    icon: ShoppingBag,
    title: 'Notes Marketplace',
    desc: 'Buy and sell textbooks, flashcards, past-question packs, and campus supplies in GHS.',
    to: '/marketplace',
  },
]

const PATHWAYS = [
  {
    level: 'JHS / BECE',
    title: 'Build rock-solid foundations',
    points: ['Core subject courses & notes', 'Timed BECE mock papers', 'Guardian consent onboarding for under-18 learners'],
  },
  {
    level: 'SHS / WASSCE',
    title: 'Master the syllabus together',
    points: ['Live whiteboard classrooms', 'Aggregate tracker & gradebook', 'Inter-school clubs & competitions'],
  },
  {
    level: 'University',
    title: 'Research, teach & earn',
    points: ['Research projects & thesis archive', 'GPA tracking & peer tutoring', 'Creator pool payouts via MoMo'],
  },
]

export function LandingPage() {
  const { user } = useAuth()

  return (
    <div className="min-h-screen bg-bg text-ink flex flex-col">
      {/* Navbar */}
      <header className="sticky top-0 z-30 bg-bg/90 backdrop-blur border-b border-line">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/">
            <BrandLogo />
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-muted">
            <Link to="/courses" className="hover:text-ink transition-colors">Courses</Link>
            <Link to="/classrooms" className="hover:text-ink transition-colors">Live Rooms</Link>
            <Link to="/tests" className="hover:text-ink transition-colors">Exams</Link>
            <Link to="/marketplace" className="hover:text-ink transition-colors">Marketplace</Link>
            <Link to="/schools" className="hover:text-ink transition-colors">Schools</Link>
          </nav>
          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            {user ? (
              <Link to="/home">
                <Button size="sm">
                  Open app <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/auth" className="hidden sm:inline-block">
                  <Button variant="ghost" size="sm">Sign in</Button>
                </Link>
                <Link to="/auth?mode=signup">
                  <Button size="sm">Get started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden paper-grid border-b border-line">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 lg:py-24 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-6"
          >
            <Badge tone="brand">
              <GraduationCap className="w-3.5 h-3.5" />
              Built for Ghana · BECE → WASSCE → University
            </Badge>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-ink leading-[1.08] text-balance">
              Students teach,{' '}
              <span className="text-brand">students learn.</span>
            </h1>

            <p className="text-base sm:text-lg text-muted leading-relaxed max-w-xl">
              A mobile-first, low-bandwidth learning platform where skuuldents enroll in courses,
              join live classrooms, practice past questions, collaborate in clubs, and earn through
              the creator economy.
            </p>

            <div className="kente-rule w-32" />

            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <Link to={user ? '/home' : '/auth?mode=signup'}>
                <Button size="lg" className="w-full sm:w-auto">
                  {user ? 'Go to dashboard' : 'Create free account'}
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </Link>
              <Link to="/courses">
                <Button variant="outline" size="lg" className="w-full sm:w-auto">
                  Explore courses
                </Button>
              </Link>
            </div>

            <div className="flex items-center gap-2 text-xs text-muted pt-2">
              <WifiOff className="w-4 h-4 text-emerald-accent shrink-0" />
              <span>PWA-ready shell with built-in Data-Saver mode for slower mobile connections.</span>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <div className="relative rounded-3xl overflow-hidden border border-line shadow-elevated bg-surface">
              <img
                src="/images/hero-students.jpg"
                alt="Students studying together on campus"
                className="w-full aspect-[4/3] object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0c1118]/75 to-transparent" />
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3 text-white">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
                    Collaborative Learning
                  </p>
                  <p className="text-sm font-bold">Courses, live whiteboards & peer Q&A</p>
                </div>
                <span className="px-3 py-1 rounded-full bg-gold text-[#142030] text-xs font-bold shrink-0">
                  GHS Economy
                </span>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="max-w-2xl mb-10">
          <p className="text-xs font-bold uppercase tracking-widest text-brand mb-2">Platform</p>
          <h2 className="text-3xl font-bold tracking-tight text-ink">
            Everything skuuldents and teachers need in one workspace
          </h2>
          <p className="text-sm sm:text-base text-muted mt-2">
            Every workflow connects directly to the live Skuul API and D1 database — courses,
            classrooms, tests, research, marketplace, and creator payouts.
          </p>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((f) => (
            <Link
              key={f.title}
              to={f.to}
              className="skuul-card p-6 group hover:border-brand/40 hover:shadow-elevated transition-all flex flex-col"
            >
              <div className="w-11 h-11 rounded-xl bg-brand-soft text-brand flex items-center justify-center mb-4 group-hover:scale-105 transition-transform">
                <f.icon className="w-5 h-5" />
              </div>
              <h3 className="text-base font-bold text-ink mb-1.5">{f.title}</h3>
              <p className="text-sm text-muted leading-relaxed flex-1">{f.desc}</p>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand mt-4">
                Open <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Academic Pathways */}
      <section className="border-y border-line bg-surface">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-5">
              <div className="rounded-3xl overflow-hidden border border-line shadow-card">
                <img
                  src="/images/live-classroom.jpg"
                  alt="Teacher leading a classroom lesson at a chalkboard"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-7 space-y-6">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-gold mb-2">Pathways</p>
                <h2 className="text-3xl font-bold tracking-tight text-ink">
                  Designed for every stage from JHS to graduation
                </h2>
              </div>
              <div className="grid sm:grid-cols-3 gap-4">
                {PATHWAYS.map((p) => (
                  <div key={p.level} className="rounded-2xl border border-line bg-bg p-4">
                    <Badge tone="gold" className="mb-3">{p.level}</Badge>
                    <h3 className="text-sm font-bold text-ink mb-2">{p.title}</h3>
                    <ul className="space-y-1.5 text-xs text-muted">
                      {p.points.map((pt) => (
                        <li key={pt} className="flex gap-2">
                          <span className="text-brand font-bold">·</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Creator Economy Banner */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
        <div className="rounded-3xl border border-line bg-surface overflow-hidden grid lg:grid-cols-12 shadow-card">
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center space-y-4">
            <Badge tone="gold" className="w-fit">
              <Wallet className="w-3.5 h-3.5" /> Creator Studio
            </Badge>
            <h2 className="text-3xl font-bold tracking-tight text-ink">
              Teach what you know. Earn directly in Ghana cedis.
            </h2>
            <p className="text-sm sm:text-base text-muted leading-relaxed">
              Publish courses, short reels, study notes, and past-question packs. Track views,
              completion scores, ledger entries, and submit Mobile Money payout requests directly
              from your studio.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link to="/creator">
                <Button variant="gold">Open Creator Studio</Button>
              </Link>
              <Link to="/auth?mode=signup">
                <Button variant="outline">Become a creator</Button>
              </Link>
            </div>
          </div>
          <div className="lg:col-span-5">
            <img
              src="/images/course-stem.jpg"
              alt="Clean study desk with notebook, geometry tools, and laptop"
              className="w-full h-full min-h-[240px] object-cover"
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-line bg-surface">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted">
          <div className="flex items-center gap-3">
            <BrandLogo />
            <span>· Students teach, students learn.</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <Link to="/courses" className="hover:text-ink">Courses</Link>
            <Link to="/tests" className="hover:text-ink">Exams</Link>
            <Link to="/schools" className="hover:text-ink">Schools</Link>
            <Link to="/marketplace" className="hover:text-ink">Marketplace</Link>
            <Link to="/admin" className="hover:text-ink">Admin</Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
