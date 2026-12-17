import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { useAppStore } from './context/store'
import { AuthPage } from './features/auth/AuthPage'
import { ResetPasswordPage } from './features/auth/ResetPasswordPage'
import { LandingPage } from './features/landing/LandingPage'
import { OnboardingPage } from './features/onboarding/OnboardingPage'
import { TeachApplyPage } from './features/auth/TeachApplyPage'
import { HomePage } from './features/home/HomePage'
import { AppLayout } from './components/layouts/AppLayout'
import { AuthLayout } from './components/layouts/AuthLayout'
import { CoursesPage } from './features/courses/CoursesPage'
import { CourseDetailPage } from './features/courses/CourseDetailPage'
import { LessonPlayerPage } from './features/courses/LessonPlayerPage'
import { TranscriptPage } from './features/courses/TranscriptPage'
import { HomeworkPage } from './features/homework/HomeworkPage'
import { HomeworkDetailPage } from './features/homework/HomeworkDetailPage'
import { ClassroomsPage } from './features/classrooms/ClassroomsPage'
import { ClassroomDetailPage } from './features/classrooms/ClassroomDetailPage'
import { LivePage } from './features/live/LivePage'
import { ReelsPage } from './features/reels/ReelsPage'
import { UploadReelPage } from './features/reels/UploadReelPage'
import { PostsPage } from './features/posts/PostsPage'
import { PostDetailPage } from './features/posts/PostDetailPage'
import { ResearchPage } from './features/research/ResearchPage'
import { ProjectPage } from './features/research/ProjectPage'
import { TestsPage } from './features/tests/TestsPage'
import { TestDetailPage } from './features/tests/TestDetailPage'
import { TakeTestPage } from './features/tests/TakeTestPage'
import { MarketplacePage } from './features/marketplace/MarketplacePage'
import { ItemDetailPage } from './features/marketplace/ItemDetailPage'
import { SchoolsPage } from './features/schools/SchoolsPage'
import { SchoolDetailPage } from './features/schools/SchoolDetailPage'
import { ClubsPage } from './features/clubs/ClubsPage'
import { ClubDetailPage } from './features/clubs/ClubDetailPage'
import { CompetitionsPage } from './features/competitions/CompetitionsPage'
import { CompetitionDetailPage } from './features/competitions/CompetitionDetailPage'
import { LeaderboardsPage } from './features/competitions/LeaderboardsPage'
import { NewsPage } from './features/news/NewsPage'
import { NewsDetailPage } from './features/news/NewsDetailPage'
import { EventsPage } from './features/events/EventsPage'
import { EventDetailPage } from './features/events/EventDetailPage'
import { ProfilePage } from './features/profile/ProfilePage'
import { GuardianPage } from './features/guardian/GuardianPage'
import { PaymentsPage } from './features/payments/PaymentsPage'
import { NotificationsPage } from './features/notifications/NotificationsPage'
import { SearchPage } from './features/search/SearchPage'
import { AdminGate, AdminLoginPage, AdminPanelPage } from './features/admin/AdminPage'
import { ToastHost } from './components/ui'
import { Dwennimmen } from './components/brand/Adinkra'

function Bootstrap() {
  const setSession = useAppStore((s) => s.setSession)
  const setInitializing = useAppStore((s) => s.setInitializing)
  const setUser = useAppStore((s) => s.setUser)
  const theme = useAppStore((s) => s.theme)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
  }, [theme])

  useEffect(() => {
    ;(async () => {
      try {
        const { api } = await import('./context/store')
        const res = await api.getSession()
        if (res.ok && res.data) {
          setSession(res.data)
          setUser(res.data.user)
        }
      } finally {
        setInitializing(false)
      }
    })()
  }, [setSession, setInitializing, setUser])

  return null
}

function AppRoutes() {
  const user = useAppStore((s) => s.user)
  const initializing = useAppStore((s) => s.initializing)
  const location = useLocation()

  const isAdminRoute = location.pathname.startsWith('/admin')
  const routeKey = initializing ? 'init' : isAdminRoute ? 'admin' : !user ? 'guest' : !user.onboarded ? 'onboard' : 'app'

  return (
    <div key={routeKey} style={{ display: 'contents' }}>
      {routeKey === 'init' && (
        <div className="splash-screen">
          <div className="splash-logo">
            <Dwennimmen size={64} />
          </div>
          <div className="splash-name">Skuuldent</div>
          <div className="splash-loader"><div className="splash-loader-fill" /></div>
        </div>
      )}

      {routeKey === 'admin' && (
        <Routes>
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin" element={<AdminGate />}>
            <Route index element={<AdminPanelPage tab="dashboard" />} />
            <Route path="users" element={<AdminPanelPage tab="users" />} />
            <Route path="schools" element={<AdminPanelPage tab="schools" />} />
            <Route path="moderation" element={<AdminPanelPage tab="moderation" />} />
            <Route path="payments" element={<AdminPanelPage tab="payments" />} />
            <Route path="content" element={<AdminPanelPage tab="content" />} />
            <Route path="competitions" element={<AdminPanelPage tab="competitions" />} />
            <Route path="news" element={<AdminPanelPage tab="news" />} />
            <Route path="analytics" element={<AdminPanelPage tab="analytics" />} />
            <Route path="audit" element={<AdminPanelPage tab="audit" />} />
            <Route path="settings" element={<AdminPanelPage tab="settings" />} />
          </Route>
        </Routes>
      )}

      {routeKey === 'guest' && (
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/reset" element={<ResetPasswordPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      )}

      {routeKey === 'onboard' && (
        <Routes>
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/teach" element={<TeachApplyPage />} />
          <Route path="*" element={<Navigate to="/onboarding" replace />} />
        </Routes>
      )}

      {routeKey === 'app' && (
        <Routes>
      <Route path="/reels" element={<ReelsPage />} />
      <Route path="/reels/upload" element={<UploadReelPage />} />
      <Route element={<AppLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/teach" element={<TeachApplyPage />} />
        <Route path="/courses" element={<CoursesPage />} />
        <Route path="/courses/transcript" element={<TranscriptPage />} />
        <Route path="/courses/:id" element={<CourseDetailPage />} />
        <Route path="/courses/:id/lesson/:lessonId" element={<LessonPlayerPage />} />
        <Route path="/homework" element={<HomeworkPage />} />
        <Route path="/homework/ask" element={<HomeworkDetailPage create />} />
        <Route path="/homework/:id" element={<HomeworkDetailPage />} />
        <Route path="/classrooms" element={<ClassroomsPage />} />
        <Route path="/classrooms/new" element={<ClassroomsPage create />} />
        <Route path="/classrooms/:id" element={<ClassroomDetailPage />} />
        <Route path="/live/:id" element={<LivePage />} />
        <Route path="/posts" element={<PostsPage />} />
        <Route path="/posts/new" element={<PostDetailPage create />} />
        <Route path="/posts/:id" element={<PostDetailPage />} />
        <Route path="/research" element={<ResearchPage />} />
        <Route path="/research/:id" element={<ProjectPage />} />
        <Route path="/tests" element={<TestsPage />} />
        <Route path="/tests/:id" element={<TestDetailPage />} />
        <Route path="/tests/:id/take/:attemptId" element={<TakeTestPage />} />
        <Route path="/marketplace" element={<MarketplacePage />} />
        <Route path="/marketplace/library" element={<ItemDetailPage library />} />
        <Route path="/marketplace/item/:id" element={<ItemDetailPage />} />
        <Route path="/schools" element={<SchoolsPage />} />
        <Route path="/schools/:id" element={<SchoolDetailPage />} />
        <Route path="/clubs" element={<ClubsPage />} />
        <Route path="/clubs/:id" element={<ClubDetailPage />} />
        <Route path="/competitions" element={<CompetitionsPage />} />
        <Route path="/competitions/:id" element={<CompetitionDetailPage />} />
        <Route path="/leaderboards" element={<LeaderboardsPage />} />
        <Route path="/news" element={<NewsPage />} />
        <Route path="/news/:id" element={<NewsDetailPage />} />
        <Route path="/events" element={<EventsPage />} />
        <Route path="/events/:id" element={<EventDetailPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/guardian" element={<GuardianPage />} />
        <Route path="/payments" element={<PaymentsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
      )}
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Bootstrap />
      <AppRoutes />
      <ToastHost />
    </BrowserRouter>
  )
}
