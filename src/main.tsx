import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import { ToastProvider } from './context/ToastContext'
import { AppLayout } from './components/layouts/AppLayout'
import { Button } from './components/ui'
import { LandingPage } from './pages/LandingPage'
import { AuthPage } from './pages/AuthPage'
import { ResetPasswordPage } from './pages/ResetPasswordPage'
import { OnboardingPage } from './pages/OnboardingPage'
import { HomePage } from './pages/HomePage'
import { CoursesPage } from './pages/CoursesPage'
import { CourseDetailPage } from './pages/CourseDetailPage'
import { ClassroomsPage } from './pages/ClassroomsPage'
import { LiveRoomPage } from './pages/LiveRoomPage'
import { ReelsPage } from './pages/ReelsPage'
import { TestsPage } from './pages/TestsPage'
import { TestRunnerPage } from './pages/TestRunnerPage'
import { QAPage } from './pages/QAPage'
import { ClubsPage } from './pages/ClubsPage'
import { SchoolsPage } from './pages/SchoolsPage'
import { MarketplacePage } from './pages/MarketplacePage'
import { PostsPage } from './pages/PostsPage'
import { ResearchPage } from './pages/ResearchPage'
import { GradesPage } from './pages/GradesPage'
import { CompetitionsPage } from './pages/CompetitionsPage'
import { NewsEventsPage } from './pages/NewsEventsPage'
import { CreatorStudioPage } from './pages/CreatorStudioPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { ProfilePage } from './pages/ProfilePage'
import { AdminPage } from './pages/AdminPage'
import './index.css'

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}

function Shell({ children }: { children: React.ReactNode }) {
  return <AppLayout>{children}</AppLayout>
}

function NotFoundPage() {
  return (
    <div className="min-h-screen bg-bg text-ink flex items-center justify-center p-6">
      <div className="skuul-card p-10 text-center max-w-md space-y-4">
        <p className="text-xs font-bold uppercase tracking-widest text-brand">404</p>
        <h1 className="text-2xl font-bold">Page not found</h1>
        <p className="text-sm text-muted">The route you visited doesn’t exist in Skuul.</p>
        <Link to="/home"><Button full>Back to dashboard</Button></Link>
      </div>
    </div>
  )
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/reset" element={<ResetPasswordPage />} />
            <Route path="/onboarding" element={<OnboardingPage />} />

            <Route path="/home" element={<Shell><HomePage /></Shell>} />
            <Route path="/courses" element={<Shell><CoursesPage /></Shell>} />
            <Route path="/courses/:id" element={<Shell><CourseDetailPage /></Shell>} />
            <Route path="/classrooms" element={<Shell><ClassroomsPage /></Shell>} />
            <Route path="/live/:sessionId" element={<Shell><LiveRoomPage /></Shell>} />
            <Route path="/reels" element={<Shell><ReelsPage /></Shell>} />
            <Route path="/tests" element={<Shell><TestsPage /></Shell>} />
            <Route path="/tests/:id" element={<Shell><TestRunnerPage /></Shell>} />
            <Route path="/qa" element={<Shell><QAPage /></Shell>} />
            <Route path="/clubs" element={<Shell><ClubsPage /></Shell>} />
            <Route path="/schools" element={<Shell><SchoolsPage /></Shell>} />
            <Route path="/marketplace" element={<Shell><MarketplacePage /></Shell>} />
            <Route path="/posts" element={<Shell><PostsPage /></Shell>} />
            <Route path="/research" element={<Shell><ResearchPage /></Shell>} />
            <Route path="/grades" element={<Shell><GradesPage /></Shell>} />
            <Route path="/competitions" element={<Shell><CompetitionsPage /></Shell>} />
            <Route path="/news" element={<Shell><NewsEventsPage /></Shell>} />
            <Route path="/creator" element={<Shell><CreatorStudioPage /></Shell>} />
            <Route path="/notifications" element={<Shell><NotificationsPage /></Shell>} />
            <Route path="/profile" element={<Shell><ProfilePage /></Shell>} />
            <Route path="/admin" element={<Shell><AdminPage /></Shell>} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  </React.StrictMode>
)
