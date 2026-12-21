export type EducationLevel = 'JHS' | 'SHS' | 'UNIVERSITY' | 'OTHER'
export type UserRole = 'skuuldent' | 'teacher' | 'school_admin' | 'admin'
export type VerificationTier = 'none' | 'self_attested' | 'school_verified' | 'official'
export type GuardianStatus = 'not_required' | 'pending' | 'approved' | 'rejected'

export interface ApiResult<T = any> {
  ok: boolean
  data?: T
  error?: string
  status?: number
}

export interface GuardianInfo {
  name: string
  phone: string
}

export interface User {
  id: string
  email: string
  email_lower?: string
  phone?: string | null
  display_name: string
  role: UserRole | string
  education_level: EducationLevel | string
  school_id?: string | null
  school_name?: string | null
  program?: string | null
  dob?: string | null
  requires_guardian?: number | boolean
  guardian?: GuardianInfo
  guardian_consent_status: GuardianStatus | string
  teacher_verification_tier?: VerificationTier | string
  teacher_verification_reason?: string | null
  payout_balance_limit_cedis?: number
  payout_balance?: number
  content_review_priority?: string
  avatar_url?: string | null
  bio?: string | null
  onboarded: number | boolean
  email_verified: number | boolean
  subscribed?: number | boolean
  locale: string
  roles: string[]
  metadata: Record<string, any>
  disabled: number | boolean
  last_seen?: string | null
  created_at: string
  updated_at: string
}

export interface Session {
  authUserId: string
  user: User
}

export interface AdminSession {
  username: string
  adminUserId: string
  loggedInAt: string
}

export interface School {
  id: string
  name: string
  short_name?: string | null
  levels: EducationLevel[] | string
  city?: string | null
  region?: string | null
  verification_tier: string
  official_badge: number
  logo_url?: string | null
  description?: string | null
  admin_user_id?: string | null
  merch_enabled: number
  created_at: string
}

export interface SchoolClaim {
  id: string
  school_id: string
  claimant_user_id: string
  proof_note: string
  evidence_type: string
  status: string
  created_at: string
  reviewed_at?: string | null
}

export interface SchoolJoinApplication {
  id: string
  school_id: string
  user_id: string
  status: string
  created_at: string
  reviewed_at?: string | null
}

export interface Club {
  id: string
  name: string
  description: string
  creator_id: string
  school_id?: string | null
  affiliation_status: string
  created_at: string
}

export interface ClubMembership {
  id: string
  club_id: string
  user_id: string
  role: string
  joined_at: string
}

export interface ClubPost {
  id: string
  club_id: string
  user_id: string
  body: string
  created_at: string
}

export interface Classroom {
  id: string
  teacher_id: string
  title: string
  subject: string
  education_level: string
  description?: string | null
  is_paid: number
  price_cedis: number
  is_public: number
  created_at: string
}

export interface Enrollment {
  id: string
  user_id: string
  classroom_id: string
  payment_method?: string | null
  enrolled_at: string
}

export interface Course {
  id: string
  title: string
  education_level: string
  subject: string
  topic?: string | null
  description?: string | null
  credit_hours: number
  is_official: number
  teacher_id?: string | null
  classroom_id?: string | null
  price_cedis: number
  created_at: string
}

export interface Lesson {
  id: string
  classroom_id?: string | null
  course_id?: string | null
  title: string
  content_type: string
  content_markdown?: string | null
  video_url?: string | null
  video_low_url?: string | null
  transcript_id?: string | null
  order: number
  created_at: string
}

export interface CourseProgress {
  id: string
  user_id: string
  course_id: string
  lesson_id?: string | null
  completed: number
  updated_at: string
}

export interface Grade {
  id: string
  user_id: string
  classroom_id?: string | null
  course_id?: string | null
  score: number
  max_score: number
  grade_letter?: string | null
  term?: string | null
  academic_year?: string | null
  created_at: string
}

export interface GPASummary {
  id: string
  user_id: string
  academic_year?: string | null
  gpa?: number | null
  aggregate?: number | null
  created_at: string
}

export interface QAQuestion {
  id: string
  user_id: string
  subject: string
  title: string
  body_markdown: string
  status: string
  created_at: string
}

export interface QAAnswer {
  id: string
  question_id: string
  user_id: string
  body_markdown: string
  upvotes: number
  created_at: string
}

export interface Reel {
  id: string
  user_id: string
  title: string
  description?: string | null
  subject?: string | null
  education_level?: string | null
  video_url?: string | null
  video_low_url?: string | null
  thumb_url?: string | null
  duration_sec?: number | null
  source_kind?: string | null
  source_lesson_id?: string | null
  transcript_id?: string | null
  moderation_status: string
  reported: number
  created_at: string
}

export interface ReelComment {
  id: string
  reel_id: string
  user_id: string
  body: string
  created_at: string
}

export interface Follow {
  id: string
  follower_id: string
  following_id: string
  kind: string
  created_at: string
}

export interface EngagementEvent {
  id: string
  user_id: string
  target_type: string
  target_id: string
  event_type: string
  created_at: string
}

export interface LongFormPost {
  id: string
  user_id: string
  title: string
  body_markdown: string
  draft: number
  created_at: string
  updated_at: string
}

export interface PostSubscription {
  id: string
  subscriber_id: string
  author_id: string
  created_at: string
}

export interface ResearchProject {
  id: string
  user_id: string
  title: string
  description?: string | null
  status: string
  created_at: string
  updated_at: string
}

export interface ResearchSource {
  id: string
  project_id: string
  title: string
  url?: string | null
  type: string
  created_at: string
}

export interface ResearchOutlineItem {
  id: string
  project_id: string
  title: string
  order: number
  created_at: string
}

export interface ProjectArchiveEntry {
  id: string
  user_id: string
  title: string
  description?: string | null
  level: string
  kind: string
  file_url?: string | null
  created_at: string
}

export interface Test {
  id: string
  title: string
  exam_type: string
  subject: string
  education_level: string
  kind: string
  duration_minutes: number
  question_count: number
  creator_id?: string | null
  classroom_id?: string | null
  is_public: number
  review_status: string
  created_at: string
}

export interface TestQuestion {
  id: string
  test_id: string
  order: number
  question_markdown: string
  options?: string | string[] | null
  correct_answer?: string | null
  solution_markdown?: string | null
  marks: number
  kind: string
}

export interface TestAttempt {
  id: string
  user_id: string
  test_id: string
  score: number
  max_score: number
  answers: string | Record<string, string>
  submitted_at: string
}

export interface Competition {
  id: string
  title: string
  description?: string | null
  creator_id: string
  start_date: string
  end_date: string
  status: string
  created_at: string
}

export interface CompetitionEntry {
  id: string
  competition_id: string
  user_id: string
  school_id?: string | null
  answers: string | Record<string, string>
  score: number
  submitted_at: string
}

export interface LeaderboardRow {
  id: string
  scope: string
  metric: string
  user_id?: string | null
  school_id?: string | null
  score: number
  rank: number
  period: string
  created_at: string
}

export interface NewsPost {
  id: string
  creator_id: string
  title: string
  body_markdown: string
  created_at: string
  updated_at: string
}

export interface EventItem {
  id: string
  creator_id: string
  title: string
  description?: string | null
  kind: string
  school_id?: string | null
  start_date: string
  end_date: string
  created_at: string
}

export interface MarketplaceItem {
  id: string
  seller_id: string
  title: string
  description?: string | null
  kind: string
  school_id?: string | null
  price_cedis: number
  status: string
  created_at: string
}

export interface Order {
  id: string
  user_id: string
  item_id: string
  payment_method: string
  amount_cedis: number
  status: string
  created_at: string
}

export interface LibraryItem {
  id: string
  user_id: string
  item_id: string
  purchased_at: string
}

export interface Subscription {
  id: string
  user_id: string
  period: string
  payment_method: string
  status: string
  started_at: string
  expires_at: string
}

export interface LedgerEntry {
  id: string
  user_id: string
  type: string
  amount_cedis: number
  note?: string | null
  reference_id?: string | null
  created_at: string
}

export interface CreatorScore {
  id: string
  user_id: string
  period: string
  score: number
  views: number
  watch_minutes: number
  likes: number
  shares: number
  enrollments: number
  completion_rate: number
  created_at: string
}

export interface Payout {
  id: string
  user_id: string
  amount_cedis: number
  momo_number: string
  momo_provider: string
  status: string
  created_at: string
  reviewed_at?: string | null
  reviewed_by?: string | null
  note?: string | null
}

export interface TeacherVerification {
  id: string
  user_id: string
  tier: string
  statement?: string | null
  school_id?: string | null
  status: string
  created_at: string
}

export interface GuardianConsent {
  id: string
  user_id: string
  guardian_name: string
  guardian_phone: string
  status: string
  created_at: string
}

export interface Report {
  id: string
  reporter_id: string
  target_type: string
  target_id: string
  reason: string
  status: string
  created_at: string
  reviewed_at?: string | null
  reviewed_by?: string | null
}

export interface AdminAuditLog {
  id: string
  actor_user_id?: string | null
  action: string
  target_type?: string | null
  target_id?: string | null
  detail?: string | null
  created_at: string
}

export interface Notification {
  id: string
  user_id: string
  kind: string
  title: string
  body: string
  read: number
  created_at: string
}

export interface Transcript {
  id: string
  video_id: string
  video_kind: string
  language: string
  status: string
  transcript_text?: string | null
  created_at: string
  updated_at: string
}

export interface LiveSession {
  id: string
  classroom_id: string
  teacher_id: string
  title: string
  is_public: number
  status: string
  started_at?: string | null
  ended_at?: string | null
  viewer_count: number
  video_url?: string | null
  recording_lesson_id?: string | null
  created_at: string
}

export interface WhiteboardSnapshot {
  id: string
  session_id: string
  data_url: string
  created_at: string
}
