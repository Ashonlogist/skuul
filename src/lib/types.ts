// ---------------------------------------------------------------------------
// Skuul domain model
// Every entity mirrors a table in the Nhost Postgres schema
// (see nhost/migrations/0001_init.sql). Text fields that can carry math store
// LaTeX-compatible markup (e.g. `\\frac{a}{b}`) — never plain text only.
// ---------------------------------------------------------------------------

export type ID = string

export type Role = 'skuuldent' | 'teacher' | 'school_admin' | 'platform_admin'

export type EducationLevel = 'JHS' | 'SHS' | 'UNIVERSITY' | 'OTHER'

export type TeacherVerificationTier = 'none' | 'self_attested' | 'school_vouched' | 'university_id' | 'manual'

export type GuardianConsentStatus = 'not_required' | 'pending' | 'granted' | 'denied'

export type SchoolVerificationTier = 'none' | 'community' | 'official'

export interface AuthUser {
  id: ID
  email: string
  phone?: string
  displayName: string
}

export interface Guardian {
  name: string
  phone: string
  email?: string
}

export interface User extends AuthUser {
  role: Role
  createdAt: string
  updatedAt: string

  // Education profile (mandatory at registration)
  educationLevel: EducationLevel
  schoolId?: ID
  schoolName?: string // denormalized, useful for unverified/other schools
  program?: string // e.g. General Arts, Science, BSc Computer Science
  dob?: string // ISO date
  requiresGuardian: boolean
  guardian?: Guardian
  guardianConsentStatus: GuardianConsentStatus

  // Teacher verification
  teacherVerificationTier: TeacherVerificationTier
  teacherVerificationReason?: string
  payoutBalanceLimitCedis: number
  payoutBalance: number // in GHS
  contentReviewPriority: 'normal' | 'low' | 'high'

  // Profile / social
  avatarUrl?: string
  bio?: string
  localLanguage?: string
  onboarded: boolean
  emailVerified: boolean
  subscribed: boolean // Skuul platform subscription
  locale: string
  isAnonymous: boolean
  defaultRole: string
  roles: string[]
  metadata: Record<string, unknown>
  phoneNumber: string | null
  phoneNumberVerified: boolean
  activeMfaType: string | null
  disabled: boolean
  lastSeen?: string | null
  isProfileComplete?: boolean
}

// ------------------------------- Schools ----------------------------------

export interface School {
  id: ID
  name: string
  shortName?: string
  levels: EducationLevel[]
  city?: string
  region?: string
  verificationTier: SchoolVerificationTier
  officialBadge?: boolean // true for official-tier
  logoUrl?: string
  description?: string
  adminUserId?: ID // school-admin who owns this school page
  merchEnabled: boolean
  createdAt: string
}

export interface SchoolClaim {
  id: ID
  schoolId: ID
  claimantUserId: ID
  proofNote: string
  evidenceType: 'official_email' | 'document' | 'admin_diligence'
  status: 'pending' | 'approved' | 'rejected'
  createdAt: string
  reviewedAt?: string
}

export interface SchoolJoinApplication {
  id: ID
  schoolId: ID
  userId: ID
  status: 'pending' | 'accepted' | 'rejected'
  createdAt: string
  reviewedAt?: string
}

// ------------------------------- Clubs ------------------------------------

export interface Club {
  id: ID
  name: string
  description: string
  creatorId: ID
  schoolId?: ID
  affiliationStatus: 'independent' | 'pending_school_approval' | 'school_approved'
  createdAt: string
}

export interface ClubMembership {
  id: ID
  clubId: ID
  userId: ID
  role: 'member' | 'admin'
  joinedAt: string
}

export interface ClubPost {
  id: ID
  clubId: ID
  userId: ID
  body: string
  createdAt: string
}

// ------------------------------ Classrooms --------------------------------

export type EnrollmentStatus = 'active' | 'left'

export interface Classroom {
  id: ID
  teacherId: ID
  title: string
  subject: string
  educationLevel: EducationLevel
  description: string
  isPaid: boolean
  priceCedis: number
  isPublic: boolean
  createdAt: string
}

export interface Enrollment {
  id: ID
  classroomId: ID
  userId: ID
  status: EnrollmentStatus
  createdAt: string
}

export interface Lesson {
  id: ID
  classroomId?: ID
  courseId?: ID
  title: string
  contentType: 'video' | 'text' | 'mixed'
  contentMarkdown?: string // LaTeX-compatible markup allowed
  videoUrl?: string
  videoLowUrl?: string
  transcriptId?: ID
  durationSec?: number
  order: number
  createdAt: string
}

// ------------------------------- Courses ----------------------------------

export interface Course {
  id: ID
  title: string
  educationLevel: EducationLevel
  subject: string
  topic: string
  description: string
  creditHours?: number // university-level only
  isOfficial: boolean // platform-made vs teacher/classroom-made
  teacherId?: ID
  classroomId?: ID
  lessons: Lesson[]
  coverUrl?: string
  priceCedis: number
  createdAt: string
}

export interface CourseProgress {
  id: ID
  courseId: ID
  userId: ID
  lessonProgress: Record<ID, { completed: boolean; lastVisitedAt: string }>
  completedAt?: string
  streakDays: number
  lastVisitedAt?: string
  percentComplete: number
  _lastStreakDay?: string
}

// --------------------------- Academic calendar -----------------------------

export interface AcademicYear {
  id: ID
  schoolId: ID
  name: string // e.g. "2026/2027"
  startDate: string
  endDate: string
  createdAt: string
}

export interface TermOrSemester {
  id: ID
  academicYearId: ID
  schoolId: ID
  name: string // "Term 1", "Semester 1"
  kind: 'term' | 'semester'
  startDate: string
  endDate: string
  createdAt: string
}

export interface GradeEntry {
  id: ID
  userId: ID
  schoolId: ID
  termOrSemesterId?: ID
  academicYearId: ID
  courseId?: ID
  courseName: string
  creditHours?: number // used for university GPA weighting
  score: number // 0-100 or exam aggregate marks
  gradeLetter?: string // A1, B2, ... F9 / A, B, C, D, F
  gradePoint?: number // 0-4 scale (university)
  kind: 'jhs_shs' | 'university'
  createdAt: string
}

export interface GpaSummary {
  id: ID
  userId: ID
  academicYearId?: ID
  termOrSemesterId?: ID
  schoolId: ID
  gpa?: number // university
  aggregate?: number // JHS/SHS aggregate
  creditHoursTaken?: number
  isCumulative: boolean
  createdAt: string
}

// ----------------------------- Homework Q&A -------------------------------

export type QaStatus = 'open' | 'answered' | 'closed'

export interface QaQuestion {
  id: ID
  userId: ID
  title: string
  bodyMarkdown: string // LaTeX allowed
  subject: string
  educationLevel: EducationLevel
  imageUrl?: string
  status: QaStatus
  createdAt: string
  reported: boolean
}

export interface QaAnswer {
  id: ID
  questionId: ID
  userId: ID
  bodyMarkdown: string
  isTeacherAnswer: boolean
  verified: boolean
  upvotes: ID[]
  createdAt: string
}

// ------------------------------- Reels ------------------------------------

export interface Reel {
  id: ID
  userId: ID
  title: string
  description: string
  subject: string
  educationLevel: EducationLevel
  videoUrl: string
  videoLowUrl?: string
  thumbUrl?: string
  durationSec: number
  sourceKind: 'upload' | 'classroom_clip' | 'live_clip'
  sourceLessonId?: ID
  transcriptId?: ID
  moderationStatus: 'pending' | 'approved' | 'removed'
  reported: boolean
  createdAt: string
}

export interface ReelComment {
  id: ID
  reelId: ID
  userId: ID
  body: string
  createdAt: string
  reported: boolean
}

export interface Follow {
  id: ID
  followerId: ID
  followingId: ID
  followingKind: 'creator' | 'long_form' | 'school'
  createdAt: string
}

export interface EngagementEvent {
  id: ID
  userId: ID
  targetType: 'reel' | 'lesson' | 'live' | 'course'
  targetId: ID
  eventType: 'watch' | 'completion' | 'like' | 'comment' | 'share' | 'follow' | 'rewatch'
  weight: number
  createdAt: string
}

// --------------------------- Long-form posts -------------------------------

export type PostVisibility = 'public' | 'subscriber_only'

export interface LongFormPost {
  id: ID
  userId: ID
  title: string
  bodyMarkdown: string // LaTeX allowed
  coverImageUrl?: string
  visibility: PostVisibility
  tags: string[]
  status: 'published' | 'draft' | 'removed'
  createdAt: string
  updatedAt: string
  reported: boolean
}

export interface PostSubscription {
  id: ID
  subscriberId: ID
  authorId: ID
  createdAt: string
}

// ------------------------------ Research ----------------------------------

export interface ResearchProject {
  id: ID
  userId: ID
  title: string
  level: EducationLevel
  kind: 'sba' | 'project_work' | 'research_paper' | 'thesis'
  status: 'draft' | 'in_progress' | 'submitted' | 'archived'
  memberIds: ID[] // group projects
  createdAt: string
  updatedAt: string
}

export interface ResearchSource {
  id: ID
  projectId: ID
  title: string
  authors?: string
  url?: string
  citationStyle: 'APA' | 'MLA' | 'Chicago'
  notes: string
  createdAt: string
}

export interface ResearchOutlineItem {
  id: ID
  projectId: ID
  title: string
  order: number
  notes: string
}

export interface ProjectArchiveEntry {
  id: ID
  title: string
  level: EducationLevel
  kind: 'sba' | 'project_work' | 'thesis' | 'dissertation'
  subject?: string
  schoolName?: string
  year: string
  authorName: string
  abstractMarkdown: string
  fileUrl?: string
  moderationStatus: 'pending' | 'published' | 'removed'
  createdAt: string
}

// -------------------------------- Tests -----------------------------------

export type TestKind = 'objective' | 'theory' | 'mixed'
export type ExamType = 'BECE' | 'WASSCE' | 'NOV_DEC_GCE' | 'GENERAL' | 'CLASSROOM'

export interface Test {
  id: ID
  title: string
  examType: ExamType
  subject: string
  educationLevel: EducationLevel
  kind: TestKind
  durationMinutes: number
  questionCount: number
  creatorId: ID
  classroomId?: ID
  isPublic: boolean
  reviewStatus: 'none' | 'pending_review' | 'approved' | 'rejected'
  createdAt: string
}

export interface TestQuestion {
  id: ID
  testId: ID
  order: number
  questionMarkdown: string // LaTeX allowed
  options?: string[] // objective answer choices (LaTeX allowed)
  correctAnswer?: string // objective only
  solutionMarkdown?: string // worked solution
  marks: number
  kind: 'objective' | 'theory'
}

export interface TestAttempt {
  id: ID
  testId: ID
  userId: ID
  startedAt: string
  submittedAt?: string
  durationSec?: number
  score: number
  maxScore: number
  answers: Record<ID, string>
  autoGraded: boolean
  createdAt: string
}

export interface AnswerVerification {
  id: ID
  targetType: 'qa_answer' | 'test_question'
  targetId: ID
  verifierId: ID
  verified: boolean
  note?: string
  createdAt: string
}

// ---------------------------- Competitions --------------------------------

export type CompetitionMode = 'async' | 'live'
export type CompetitionStatus = 'draft' | 'scheduled' | 'open' | 'in_progress' | 'completed'

export interface Competition {
  id: ID
  title: string
  mode: CompetitionMode
  status: CompetitionStatus
  level: EducationLevel
  startAt: string
  endAt: string
  roundDurationMinutes: number
  questionBankTestIds: ID[]
  schools: ID[] // competing school ids
  createdAt: string
  creatorId: ID // platform admin id
}

export interface CompetitionEntry {
  id: ID
  competitionId: ID
  schoolId: ID
  score: number
  answeredQuestions: ID[]
  submittedAt?: string
  createdAt: string
}

export interface LeaderboardRow {
  id: ID
  scope: 'school' | 'individual'
  userId?: ID
  schoolId?: ID
  metric: string // e.g. 'competitions', 'tests', 'teaching', 'overall'
  score: number
  period: string // e.g. '2026-2027' or 'all-time'
  updatedAt: string
}

// ---------------------------- News & events -------------------------------

export interface NewsPost {
  id: ID
  title: string
  bodyMarkdown: string
  category: 'exam_board' | 'scholarship' | 'competition' | 'platform' | 'general'
  isPinned: boolean
  createdAt: string
  createdByUserId: ID
}

export interface EventItem {
  id: ID
  title: string
  description: string
  startsAt: string
  endsAt: string
  kind: 'competition' | 'live_class' | 'exam_deadline' | 'school' | 'general'
  schoolId?: ID
  reminderSent: boolean
  createdAt: string
}

// ----------------------------- Marketplace --------------------------------

export type MarketplaceItemKind = 'textbook' | 'merch'

export interface MarketplaceItem {
  id: ID
  kind: MarketplaceItemKind
  title: string
  description: string
  priceCedis: number
  coverUrl?: string
  fileUrl?: string // digital textbook
  schoolId?: ID // merch stores are tied to a school
  sellerId?: ID
  sellerKind: 'platform' | 'school' | 'teacher'
  moderationStatus: 'pending' | 'approved' | 'removed'
  createdAt: string
}

export interface Order {
  id: ID
  buyerId: ID
  items: { itemId: ID; qty: number; unitPriceCedis: number }[]
  totalCedis: number
  currency: 'GHS'
  paymentMethod: 'mtn_momo' | 'vodafone_cash' | 'airteltigo_money' | 'card' | 'balance'
  status: 'pending' | 'paid' | 'failed' | 'refunded'
  providerRef?: string
  ledgerEntryId?: ID
  createdAt: string
}

export interface LibraryItem {
  id: ID
  userId: ID
  itemId: ID // marketplace textbook id
  purchasedAt: string
}

// ----------------------- Subscriptions & payouts ---------------------------

export type SubscriptionStatus = 'active' | 'cancelled' | 'past_due'

export interface Subscription {
  id: ID
  userId: ID
  status: SubscriptionStatus
  period: 'monthly' | 'yearly'
  priceCedis: number
  startedAt: string
  nextBillingAt: string
  providerRef?: string
  createdAt: string
}

export interface LedgerEntry {
  id: ID
  type:
    | 'purchase'
    | 'subscription'
    | 'creator_fund_allocation'
    | 'classroom_enrollment'
    | 'payout'
    | 'refund'
    | 'manual_adjustment'
  userId: ID
  amountCedis: number // signed; negative = outflow/payout
  referenceId?: ID
  note?: string
  createdAt: string
}

export interface CreatorScore {
  id: ID
  userId: ID
  period: string // e.g. "2026-08"
  views: number
  watchMinutes: number
  likes: number
  shares: number
  enrollments: number
  score: number
  allocatedCedis: number
  createdAt: string
}

export type PayoutStatus = 'pending' | 'approved' | 'paid' | 'denied'

export interface PayoutRequest {
  id: ID
  userId: ID
  amountCedis: number
  momoNumber: string
  momoProvider: 'mtn' | 'vodafone' | 'airteltigo'
  status: PayoutStatus
  reviewedBy?: ID
  reviewedAt?: string
  note?: string
  createdAt: string
}

// ------------------------ Verification & consent ---------------------------

export interface TeacherVerification {
  id: ID
  userId: ID
  tier: TeacherVerificationTier
  statement: string
  schoolId?: ID
  status: 'pending' | 'approved' | 'rejected' | 'probation'
  reviewedBy?: ID
  createdAt: string
  reviewedAt?: string
}

export interface GuardianConsent {
  id: ID
  userId: ID
  guardianName: string
  guardianPhone: string
  status: GuardianConsentStatus
  consentedAt?: string
  createdAt: string
}

export interface DocumentUpload {
  id: ID
  userId: ID
  kind: 'student_id' | 'school_claim_evidence' | 'guardian_consent'
  fileUrl: string // stored in restricted bucket; never publicly accessible
  status: 'pending' | 'reviewed'
  createdAt: string
}

// ------------------------------- Admin ------------------------------------

export interface AdminAuditLog {
  id: ID
  actorUserId: ID
  action: string
  targetType?: string
  targetId?: ID
  detail?: string
  createdAt: string
}

export interface ReportItem {
  id: ID
  reporterId: ID
  targetType: 'reel' | 'qa_question' | 'qa_answer' | 'post' | 'live' | 'marketplace' | 'comment'
  targetId: ID
  reason: string
  status: 'open' | 'resolved' | 'dismissed'
  createdAt: string
}

// ------------------------------ Notifications ------------------------------

export interface AppNotification {
  id: ID
  userId: ID
  kind:
    | 'guardian_consent'
    | 'teacher_verified'
    | 'classroom_enrollment'
    | 'new_answer'
    | 'answer_verified'
    | 'new_follower'
    | 'new_post'
    | 'subscription'
    | 'payout'
    | 'competition'
    | 'event_reminder'
    | 'news'
    | 'club_join'
  title: string
  body: string
  read: boolean
  createdAt: string
}
