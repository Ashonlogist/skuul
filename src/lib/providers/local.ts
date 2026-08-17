// ---------------------------------------------------------------------------
// LOCAL DataProvider — a complete in-browser simulation of the Skuul backend.
//
// Used automatically when no Supabase credentials are configured (the default),
// so the app runs end-to-end out of the box and on Netlify previews. It
// mirrors the Supabase schema 1:1 (same tables, same shapes), persists to
// localStorage, and seeds realistic Ghanaian demo content. Switching to the
// real backend is a single env change (VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY).
//
// Passwords are only ever stored hashed, even in local mode.
// ---------------------------------------------------------------------------

import type {
  User, School, SchoolClaim, SchoolJoinApplication, Club, ClubMembership, ClubPost,
  Classroom, Enrollment, Lesson, Course, CourseProgress, AcademicYear, TermOrSemester,
  GradeEntry, GpaSummary, QaQuestion, QaAnswer, Reel, ReelComment, Follow, EngagementEvent,
  LongFormPost, PostSubscription, ResearchProject, ResearchSource, ResearchOutlineItem,
  ProjectArchiveEntry, Test, TestQuestion, TestAttempt, AnswerVerification, Competition,
  CompetitionEntry, LeaderboardRow, NewsPost, EventItem, MarketplaceItem, Order, LibraryItem,
  Subscription, LedgerEntry, CreatorScore, PayoutRequest, TeacherVerification, GuardianConsent,
  DocumentUpload, AdminAuditLog, ReportItem, AppNotification, ID, EducationLevel,
} from '../types'
import type {
  DataProvider, ApiResult, Session, AdminSession, SignupBasicInput, EducationProfileInput,
  TeacherVerificationInput, FeedOptions, Transcript, TranscriptRequest, CreatorScoreWeights,
  PayoutPoolHealth, AnalyticsSummary, TranscriptData, LiveSessionView,
} from './types'
import { defaultCreatorScoreWeights } from './types'
import { uid, nowIso, sha256Hex, monthKey, isEmail } from '../utils'
import { rankFeed, DEFAULT_WEIGHTS, computeCreatorSignals, computeCreatorScore, allocatePool } from '../ranking/recommender'
import { jhsShsAggregate, universityGpa, scoreToWasceGrade, scoreToUniGrade } from '../grades'
import { getPaymentsProvider } from '../payments'
import { getStreamProvider } from '../streaming'
import { getTranscriptProvider } from '../transcripts'
import { createSupabaseProvider } from './supabase'

const DB_KEY = 'skuul.db.v1'

// Widely available sample videos used only for the local/demo provider.
// Real uploads replace these in production.
const SAMPLE_VIDEOS = {
  blaze: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  escapes: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
  fun: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
  joyrides: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
  meltdown: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
  bbb: 'https://storage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  elephant: 'https://storage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
}

interface LocalDB {
  users: User[]
  schools: School[]
  schoolClaims: SchoolClaim[]
  joinApplications: SchoolJoinApplication[]
  clubs: Club[]
  clubMemberships: ClubMembership[]
  clubPosts: ClubPost[]
  classrooms: Classroom[]
  enrollments: Enrollment[]
  lessons: Lesson[]
  courses: Course[]
  progress: CourseProgress[]
  academicYears: AcademicYear[]
  terms: TermOrSemester[]
  grades: GradeEntry[]
  gpaSummaries: GpaSummary[]
  qaQuestions: QaQuestion[]
  qaAnswers: QaAnswer[]
  reels: Reel[]
  reelComments: ReelComment[]
  follows: Follow[]
  engagementEvents: EngagementEvent[]
  posts: LongFormPost[]
  postSubscriptions: PostSubscription[]
  projects: ResearchProject[]
  sources: ResearchSource[]
  outlineItems: ResearchOutlineItem[]
  archive: ProjectArchiveEntry[]
  tests: Test[]
  testQuestions: TestQuestion[]
  attempts: TestAttempt[]
  answerVerifications: AnswerVerification[]
  competitions: Competition[]
  competitionEntries: CompetitionEntry[]
  leaderboards: LeaderboardRow[]
  news: NewsPost[]
  events: EventItem[]
  marketplace: MarketplaceItem[]
  orders: Order[]
  library: LibraryItem[]
  subscriptions: Subscription[]
  ledger: LedgerEntry[]
  creatorScores: CreatorScore[]
  payouts: PayoutRequest[]
  teacherVerifications: TeacherVerification[]
  guardianConsents: GuardianConsent[]
  documents: DocumentUpload[]
  auditLog: AdminAuditLog[]
  reports: ReportItem[]
  notifications: AppNotification[]
  transcripts: Transcript[]
  liveSessions: LiveSessionView[]
  whiteboardSnapshots: { sessionId: ID; dataUrl: string }[]
  pwHashes: Record<ID, string> // user id -> sha256 hash (local mode only)
  emailCodes: Record<ID, { code: string; expiresAt: number }>
  resetTokens: Record<string, { userId: ID; expiresAt: number }>
  adminCredentials: { username: string; passwordHash: string }
  creatorWeights: CreatorScoreWeights
  verificationStatus: Record<ID, { emailVerified: boolean; fullyOnboarded: boolean }>
  suspended: Record<ID, boolean>
}

function emptyDB(): LocalDB {
  return {
    users: [], schools: [], schoolClaims: [], joinApplications: [], clubs: [], clubMemberships: [],
    clubPosts: [], classrooms: [], enrollments: [], lessons: [], courses: [], progress: [],
    academicYears: [], terms: [], grades: [], gpaSummaries: [], qaQuestions: [], qaAnswers: [],
    reels: [], reelComments: [], follows: [], engagementEvents: [], posts: [], postSubscriptions: [],
    projects: [], sources: [], outlineItems: [], archive: [], tests: [], testQuestions: [],
    attempts: [], answerVerifications: [], competitions: [], competitionEntries: [], leaderboards: [],
    news: [], events: [], marketplace: [], orders: [], library: [], subscriptions: [], ledger: [],
    creatorScores: [], payouts: [], teacherVerifications: [], guardianConsents: [], documents: [],
    auditLog: [], reports: [], notifications: [], transcripts: [], liveSessions: [], whiteboardSnapshots: [],
    pwHashes: {}, emailCodes: {}, resetTokens: {}, adminCredentials: { username: 'auntie', passwordHash: '' },
    creatorWeights: defaultCreatorScoreWeights(), verificationStatus: {}, suspended: {},
  }
}

function loadDB(): LocalDB {
  try {
    const raw = localStorage.getItem(DB_KEY)
    if (raw) return JSON.parse(raw) as LocalDB
  } catch {
    /* corrupted storage — reseed */
  }
  const db = emptyDB()
  seed(db)
  persist(db)
  return db
}

function persist(db: LocalDB) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db))
  } catch {
    /* storage full — keep in-memory */
  }
}

function ok<T>(data: T): ApiResult<T> {
  return { ok: true, data }
}
function err<T = never>(error: string): ApiResult<T> {
  return { ok: false, error }
}

async function hash(text: string): Promise<string> {
  return sha256Hex(text)
}

function daysAgoIso(days: number, offsetHours = 0): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  d.setHours(d.getHours() - offsetHours)
  return d.toISOString()
}

function daysAheadIso(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString()
}

// ------------------------------- SEED --------------------------------------

async function seed(db: LocalDB) {
  const t0 = nowIso()

  // Admin (platform god / founder). Local-mode credentials only.
  db.adminCredentials.passwordHash = await hash('skuul-admin-1')

  // --- Users ------------------------------------------------------------
  const auntie: User = {
    id: 'user_auntie', email: 'auntie@skuul.app', phone: '', displayName: 'Auntie Skuul',
    role: 'platform_admin', createdAt: daysAgoIso(400), updatedAt: t0,
    educationLevel: 'OTHER', schoolId: undefined, schoolName: undefined, program: undefined,
    dob: '1960-01-01', requiresGuardian: false, guardian: undefined, guardianConsentStatus: 'not_required',
    teacherVerificationTier: 'manual', teacherVerificationReason: 'Founder', payoutBalanceLimitCedis: 0,
    payoutBalance: 0, contentReviewPriority: 'high', onboarded: true, emailVerified: true, subscribed: true,
    locale: 'en', isAnonymous: false, defaultRole: 'user', roles: ['user', 'platform_admin'], metadata: {},
    phoneNumber: null, phoneNumberVerified: false, activeMfaType: null, disabled: false,
  }

  const maameAkos: User = {
    id: 'user_akos', email: 'maame.akos@skuul.app', phone: '0244000001', displayName: 'Maame Akos',
    role: 'teacher', createdAt: daysAgoIso(200), updatedAt: t0,
    educationLevel: 'SHS', schoolId: 'sch_achimota', schoolName: 'Achimota School', program: 'General Science',
    dob: '1998-05-14', requiresGuardian: false, guardian: undefined, guardianConsentStatus: 'not_required',
    teacherVerificationTier: 'school_vouched', teacherVerificationReason: 'Teaching Core Maths & Integrated Science to WASSCE candidates',
    payoutBalanceLimitCedis: 5000, payoutBalance: 124.5, contentReviewPriority: 'high', onboarded: true, emailVerified: true, subscribed: true,
    locale: 'en', isAnonymous: false, defaultRole: 'user', roles: ['user', 'teacher'], metadata: {},
    phoneNumber: '0244000001', phoneNumberVerified: false, activeMfaType: null, disabled: false,
  }

  const teacherKwame: User = {
    id: 'user_kwame', email: 'kwame.teaches@skuul.app', phone: '0277000002', displayName: 'Kwame Teaches',
    role: 'teacher', createdAt: daysAgoIso(120), updatedAt: t0,
    educationLevel: 'UNIVERSITY', schoolId: 'sch_ug', schoolName: 'University of Ghana', program: 'BSc Computer Science',
    dob: '2001-03-02', requiresGuardian: false, guardian: undefined, guardianConsentStatus: 'not_required',
    teacherVerificationTier: 'university_id', teacherVerificationReason: 'Teaching programming fundamentals and Elective ICT',
    payoutBalanceLimitCedis: 3000, payoutBalance: 0, contentReviewPriority: 'normal', onboarded: true, emailVerified: true, subscribed: false,
    locale: 'en', isAnonymous: false, defaultRole: 'user', roles: ['user', 'teacher'], metadata: {},
    phoneNumber: '0277000002', phoneNumberVerified: false, activeMfaType: null, disabled: false,
  }

  const jhsStudent: User = {
    id: 'user_ama', email: 'ama.student@skuul.app', phone: '', displayName: 'Ama Owusu',
    role: 'skuuldent', createdAt: daysAgoIso(30), updatedAt: t0,
    educationLevel: 'JHS', schoolId: 'sch_dechi', schoolName: 'L.I. Dechi Junior High School', program: undefined,
    dob: '2012-08-20', requiresGuardian: true,
    guardian: { name: 'Mama Comfort Owusu', phone: '0244000003', email: 'comfort@example.com' },
    guardianConsentStatus: 'granted',
    teacherVerificationTier: 'none', payoutBalanceLimitCedis: 0, payoutBalance: 0,
    contentReviewPriority: 'normal', onboarded: true, emailVerified: true, subscribed: false,
    locale: 'en', isAnonymous: false, defaultRole: 'user', roles: ['user'], metadata: {},
    phoneNumber: null, phoneNumberVerified: false, activeMfaType: null, disabled: false,
  }

  const uniStudent: User = {
    id: 'user_kojo', email: 'kojo@student.univ.edu', phone: '0550000004', displayName: 'Kojo Mensah',
    role: 'skuuldent', createdAt: daysAgoIso(90), updatedAt: t0,
    educationLevel: 'UNIVERSITY', schoolId: 'sch_knust', schoolName: 'KNUST', program: 'BSc Computer Science',
    dob: '2003-11-11', requiresGuardian: false, guardian: undefined, guardianConsentStatus: 'not_required',
    teacherVerificationTier: 'none', payoutBalanceLimitCedis: 0, payoutBalance: 0,
    contentReviewPriority: 'normal', onboarded: true, emailVerified: true, subscribed: true,
    locale: 'en', isAnonymous: false, defaultRole: 'user', roles: ['user'], metadata: {},
    phoneNumber: '0550000004', phoneNumberVerified: false, activeMfaType: null, disabled: false,
  }

  const shsStudent: User = {
    id: 'user_efua', email: 'efua@stu.mail.com', phone: '0200000005', displayName: 'Efua Boateng',
    role: 'skuuldent', createdAt: daysAgoIso(15), updatedAt: t0,
    educationLevel: 'SHS', schoolId: 'sch_prempeh', schoolName: 'Prempeh College', program: 'General Arts',
    dob: '2009-01-30', requiresGuardian: true,
    guardian: { name: 'Papa Boateng', phone: '0266000006' },
    guardianConsentStatus: 'pending',
    teacherVerificationTier: 'none', payoutBalanceLimitCedis: 0, payoutBalance: 0,
    contentReviewPriority: 'normal', onboarded: true, emailVerified: true, subscribed: false,
    locale: 'en', isAnonymous: false, defaultRole: 'user', roles: ['user'], metadata: {},
    phoneNumber: '0200000005', phoneNumberVerified: false, activeMfaType: null, disabled: false,
  }

  const schoolAdmin: User = {
    id: 'user_head', email: 'head@achimota.edu.gh', phone: '', displayName: 'Mr. Appiah (Achimota Admin)',
    role: 'school_admin', createdAt: daysAgoIso(180), updatedAt: t0,
    educationLevel: 'OTHER', schoolId: 'sch_achimota', schoolName: 'Achimota School', program: undefined,
    dob: '1978-04-04', requiresGuardian: false, guardian: undefined, guardianConsentStatus: 'not_required',
    teacherVerificationTier: 'manual', payoutBalanceLimitCedis: 0, payoutBalance: 0,
    contentReviewPriority: 'high', onboarded: true, emailVerified: true, subscribed: false,
    locale: 'en', isAnonymous: false, defaultRole: 'user', roles: ['user', 'school_admin'], metadata: {},
    phoneNumber: null, phoneNumberVerified: false, activeMfaType: null, disabled: false,
  }

  db.users.push(auntie, maameAkos, teacherKwame, jhsStudent, uniStudent, shsStudent, schoolAdmin)
  for (const u of db.users) {
    const demoPw = u.id === 'user_auntie' ? 'skuul-admin-1' : 'Password123!'
    db.pwHashes[u.id] = await hash(demoPw)
    db.verificationStatus[u.id] = { emailVerified: true, fullyOnboarded: u.onboarded }
  }

  // --- Schools -----------------------------------------------------------
  db.schools.push(
    { id: 'sch_achimota', name: 'Achimota School', shortName: 'Achimota', levels: ['SHS'], city: 'Accra', region: 'Greater Accra', verificationTier: 'official', officialBadge: true, adminUserId: 'user_head', merchEnabled: true, createdAt: daysAgoIso(180) },
    { id: 'sch_ug', name: 'University of Ghana', shortName: 'UG / Legon', levels: ['UNIVERSITY'], city: 'Accra', region: 'Greater Accra', verificationTier: 'official', officialBadge: true, merchEnabled: true, createdAt: daysAgoIso(300) },
    { id: 'sch_knust', name: 'Kwame Nkrumah University of Science and Technology', shortName: 'KNUST', levels: ['UNIVERSITY'], city: 'Kumasi', region: 'Ashanti', verificationTier: 'official', officialBadge: true, merchEnabled: false, createdAt: daysAgoIso(300) },
    { id: 'sch_prempeh', name: 'Prempeh College', shortName: 'Prempeh', levels: ['SHS'], city: 'Kumasi', region: 'Ashanti', verificationTier: 'official', officialBadge: true, merchEnabled: false, createdAt: daysAgoIso(200) },
    { id: 'sch_dechi', name: 'L.I. Dechi Junior High School', shortName: 'Dechi JHS', levels: ['JHS'], city: 'Nkawkaw', region: 'Eastern', verificationTier: 'community', officialBadge: false, merchEnabled: false, createdAt: daysAgoIso(40) },
    { id: 'sch_community', name: 'Kumasi Coding Club (Community)', shortName: 'KCC', levels: ['SHS', 'UNIVERSITY'], city: 'Kumasi', region: 'Ashanti', verificationTier: 'community', officialBadge: false, merchEnabled: false, createdAt: daysAgoIso(10) },
  )

  db.schoolClaims.push({
    id: uid('claim'), schoolId: 'sch_achimota', claimantUserId: 'user_head',
    proofNote: 'Official @achimota.edu.gh email domain confirmed', evidenceType: 'official_email',
    status: 'approved', createdAt: daysAgoIso(170), reviewedAt: daysAgoIso(169),
  })

  // --- Academic calendar (school-owned; Achimota 2025/2026 + 2026/2027) --
  const year1: AcademicYear = { id: 'year_2526', schoolId: 'sch_achimota', name: '2025/2026', startDate: '2025-09-15', endDate: '2026-07-31', createdAt: daysAgoIso(200) }
  const year2: AcademicYear = { id: 'year_2627', schoolId: 'sch_achimota', name: '2026/2027', startDate: '2026-09-14', endDate: '2027-07-30', createdAt: daysAgoIso(5) }
  db.academicYears.push(year1, year2)
  db.terms.push(
    { id: 'term_2526_1', academicYearId: year1.id, schoolId: year1.schoolId, name: 'Term 1', kind: 'term', startDate: '2025-09-15', endDate: '2025-12-05', createdAt: daysAgoIso(200) },
    { id: 'term_2526_2', academicYearId: year1.id, schoolId: year1.schoolId, name: 'Term 2', kind: 'term', startDate: '2026-01-05', endDate: '2026-04-03', createdAt: daysAgoIso(200) },
    { id: 'term_2526_3', academicYearId: year1.id, schoolId: year1.schoolId, name: 'Term 3', kind: 'term', startDate: '2026-04-20', endDate: '2026-07-31', createdAt: daysAgoIso(200) },
  )
  const knustYear: AcademicYear = { id: 'year_knust_2627', schoolId: 'sch_knust', name: '2026/2027', startDate: '2026-08-17', endDate: '2027-05-30', createdAt: daysAgoIso(30) }
  db.academicYears.push(knustYear)
  db.terms.push(
    { id: 'sem_knust_1', academicYearId: knustYear.id, schoolId: knustYear.schoolId, name: 'Semester 1', kind: 'semester', startDate: '2026-08-17', endDate: '2026-12-18', createdAt: daysAgoIso(30) },
    { id: 'sem_knust_2', academicYearId: knustYear.id, schoolId: knustYear.schoolId, name: 'Semester 2', kind: 'semester', startDate: '2027-01-11', endDate: '2027-05-30', createdAt: daysAgoIso(30) },
  )

  // --- Grades: Ama (JHS/SHS) + Kojo (university) -------------------------
  db.grades.push(
    { id: uid('g'), userId: 'user_ama', schoolId: 'sch_dechi', termOrSemesterId: 'term_2526_1', academicYearId: 'year_2526', courseName: 'Mathematics', score: 84, gradeLetter: 'B2', gradePoint: 2, kind: 'jhs_shs', createdAt: daysAgoIso(50) },
    { id: uid('g'), userId: 'user_ama', schoolId: 'sch_dechi', termOrSemesterId: 'term_2526_1', academicYearId: 'year_2526', courseName: 'English Language', score: 71, gradeLetter: 'B3', gradePoint: 3, kind: 'jhs_shs', createdAt: daysAgoIso(50) },
    { id: uid('g'), userId: 'user_ama', schoolId: 'sch_dechi', termOrSemesterId: 'term_2526_1', academicYearId: 'year_2526', courseName: 'Integrated Science', score: 92, gradeLetter: 'A1', gradePoint: 1, kind: 'jhs_shs', createdAt: daysAgoIso(50) },
    { id: uid('g'), userId: 'user_ama', schoolId: 'sch_dechi', termOrSemesterId: 'term_2526_1', academicYearId: 'year_2526', courseName: 'Social Studies', score: 66, gradeLetter: 'C5', gradePoint: 5, kind: 'jhs_shs', createdAt: daysAgoIso(50) },
    { id: uid('g'), userId: 'user_ama', schoolId: 'sch_dechi', termOrSemesterId: 'term_2526_1', academicYearId: 'year_2526', courseName: 'B.Tech / ICT', score: 88, gradeLetter: 'B2', gradePoint: 2, kind: 'jhs_shs', createdAt: daysAgoIso(50) },
    { id: uid('g'), userId: 'user_ama', schoolId: 'sch_dechi', termOrSemesterId: 'term_2526_1', academicYearId: 'year_2526', courseName: 'Ghanaian Language', score: 78, gradeLetter: 'B3', gradePoint: 3, kind: 'jhs_shs', createdAt: daysAgoIso(50) },

    { id: uid('g'), userId: 'user_kojo', schoolId: 'sch_knust', termOrSemesterId: 'sem_knust_1', academicYearId: 'year_knust_2627', courseName: 'DCIT 201 Programming I', creditHours: 3, score: 86, kind: 'university', createdAt: daysAgoIso(40) },
    { id: uid('g'), userId: 'user_kojo', schoolId: 'sch_knust', termOrSemesterId: 'sem_knust_1', academicYearId: 'year_knust_2627', courseName: 'MATH 181 Calculus', creditHours: 3, score: 74, kind: 'university', createdAt: daysAgoIso(40) },
    { id: uid('g'), userId: 'user_kojo', schoolId: 'sch_knust', termOrSemesterId: 'sem_knust_1', academicYearId: 'year_knust_2627', courseName: 'DCIT 101 Intro to Computing', creditHours: 2, score: 91, kind: 'university', createdAt: daysAgoIso(40) },
    { id: uid('g'), userId: 'user_kojo', schoolId: 'sch_knust', termOrSemesterId: 'sem_knust_1', academicYearId: 'year_knust_2627', courseName: 'STAT 101 Statistics I', creditHours: 2, score: 68, kind: 'university', createdAt: daysAgoIso(40) },
    { id: uid('g'), userId: 'user_kojo', schoolId: 'sch_knust', termOrSemesterId: 'sem_knust_1', academicYearId: 'year_knust_2627', courseName: 'ENGL 101 Academic Writing', creditHours: 2, score: 82, kind: 'university', createdAt: daysAgoIso(40) },
  )

  // --- Courses -------------------------------------------------------------
  db.courses.push(
    {
      id: 'course_core_maths', title: 'Core Mathematics for WASSCE', educationLevel: 'SHS', subject: 'Mathematics (Core)',
      topic: 'Algebra & Geometry', description: 'The complete Core Maths syllabus: quadratic equations, indices, logarithms, sets, statistics and mensuration — built around past WASSCE questions.',
      isOfficial: true, lessons: [], coverUrl: undefined, priceCedis: 0, createdAt: daysAgoIso(150),
    },
    {
      id: 'course_science', title: 'Integrated Science (BECE) — Made Simple', educationLevel: 'JHS', subject: 'Integrated Science',
      topic: 'Core Science', description: 'BECE Integrated Science with practice questions and worked answers for every topic.',
      isOfficial: true, lessons: [], coverUrl: undefined, priceCedis: 0, createdAt: daysAgoIso(150),
    },
    {
      id: 'course_programming', title: 'Introduction to Programming (Python)', educationLevel: 'UNIVERSITY', subject: 'Computer Science',
      topic: 'Programming', description: 'Variables, conditionals, loops and functions in Python with hands-on exercises.',
      isOfficial: true, creditHours: 3, lessons: [], coverUrl: undefined, priceCedis: 0, createdAt: daysAgoIso(120),
    },
    {
      id: 'course_teacher_econ', title: 'Economics: Demand & Supply', educationLevel: 'SHS', subject: 'Economics',
      topic: 'Microeconomics', description: 'A practical walkthrough of demand, supply and market equilibrium for General Arts students.',
      isOfficial: false, teacherId: 'user_akos', lessons: [], coverUrl: undefined, priceCedis: 15, createdAt: daysAgoIso(60),
    },
  )

  db.lessons.push(
    { id: 'les_cm1', courseId: 'course_core_maths', title: 'Quadratic Equations by Factorisation', contentType: 'video', videoUrl: SAMPLE_VIDEOS.blaze, videoLowUrl: SAMPLE_VIDEOS.blaze, transcriptId: 'transcript_cm1', durationSec: 180, order: 1, contentMarkdown: 'Solving $ax^2 + bx + c = 0$ by factorisation.\n\nGiven $x^2 - 5x + 6 = 0$, we factor to $(x - 2)(x - 3) = 0$, so $x = 2$ or $x = 3$.', createdAt: daysAgoIso(140) },
    { id: 'les_cm2', courseId: 'course_core_maths', title: 'The Quadratic Formula', contentType: 'mixed', videoUrl: SAMPLE_VIDEOS.escapes, transcriptId: 'transcript_cm2', durationSec: 240, order: 2, contentMarkdown: 'For $ax^2 + bx + c = 0$:  $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$\n\nPractice with $x^2 + 4x - 21 = 0$.', createdAt: daysAgoIso(140) },
    { id: 'les_cm3', courseId: 'course_core_maths', title: 'Simultaneous Equations', contentType: 'text', order: 3, contentMarkdown: 'Solve the pair $2x + y = 7$ and $x - y = 2$ by elimination.', createdAt: daysAgoIso(138) },
    { id: 'les_is1', courseId: 'course_science', title: 'Measurements and Units', contentType: 'video', videoUrl: SAMPLE_VIDEOS.fun, durationSec: 200, order: 1, contentMarkdown: 'SI units: metre, kilogram, second. Derived quantities like density $\\rho = \\frac{m}{V}$.', createdAt: daysAgoIso(140) },
    { id: 'les_is2', courseId: 'course_science', title: 'Force and Pressure', contentType: 'text', order: 2, contentMarkdown: 'Pressure $P = \\frac{F}{A}$. A force of 40 N on an area of $0.5\\,m^2$ gives $P = 80\\,Pa$.', createdAt: daysAgoIso(138) },
    { id: 'les_py1', courseId: 'course_programming', title: 'Variables and Types', contentType: 'video', videoUrl: SAMPLE_VIDEOS.joyrides, durationSec: 300, order: 1, contentMarkdown: '```python\nage = 17\nname = "Ama"\n```', createdAt: daysAgoIso(110) },
    { id: 'les_py2', courseId: 'course_programming', title: 'Loops and Functions', contentType: 'text', order: 2, contentMarkdown: '```python\ndef greet(name):\n    return f"Akwaaba, {name}!"\n```', createdAt: daysAgoIso(108) },
    { id: 'les_eco1', courseId: 'course_teacher_econ', title: 'What Is Demand?', contentType: 'video', videoUrl: SAMPLE_VIDEOS.meltdown, durationSec: 220, order: 1, contentMarkdown: 'Demand is the quantity consumers are willing and able to buy at each price.', createdAt: daysAgoIso(55) },
    { id: 'les_eco2', courseId: 'course_teacher_econ', title: 'Market Equilibrium', contentType: 'text', order: 2, contentMarkdown: 'Equilibrium where demand $D$ equals supply $S$: $D = S$.', createdAt: daysAgoIso(52) },
  )

  db.progress.push({ id: uid('p'), courseId: 'course_core_maths', userId: 'user_kojo', lessonProgress: { les_cm1: { completed: true, lastVisitedAt: daysAgoIso(3) }, les_cm2: { completed: false, lastVisitedAt: daysAgoIso(1) } }, streakDays: 4, lastVisitedAt: daysAgoIso(1), percentComplete: 33 })

  // --- Classrooms -----------------------------------------------------------
  db.classrooms.push(
    { id: 'class_maths', teacherId: 'user_akos', title: 'WASSCE Core Maths Booster', subject: 'Mathematics (Core)', educationLevel: 'SHS', description: 'Weekly live classes and recorded lessons to push your Core Maths to A1.', isPaid: true, priceCedis: 20, isPublic: true, createdAt: daysAgoIso(60) },
    { id: 'class_prog', teacherId: 'user_kwame', title: 'Intro to Programming Bootcamp', subject: 'Elective ICT', educationLevel: 'SHS', description: 'From zero to building your first web app.', isPaid: false, priceCedis: 0, isPublic: true, createdAt: daysAgoIso(50) },
  )
  db.enrollments.push(
    { id: uid('e'), classroomId: 'class_maths', userId: 'user_kojo', status: 'active', createdAt: daysAgoIso(40) },
    { id: uid('e'), classroomId: 'class_prog', userId: 'user_efua', status: 'active', createdAt: daysAgoIso(30) },
  )

  // --- Reels ----------------------------------------------------------------
  db.reels.push(
    { id: 'reel_1', userId: 'user_akos', title: 'Factorising Quadratics in 60 seconds', description: 'Quick trick: find two numbers that multiply to c and add to b.', subject: 'Mathematics (Core)', educationLevel: 'SHS', videoUrl: SAMPLE_VIDEOS.fun, videoLowUrl: SAMPLE_VIDEOS.fun, durationSec: 45, sourceKind: 'upload', moderationStatus: 'approved', reported: false, createdAt: daysAgoIso(10) },
    { id: 'reel_2', userId: 'user_akos', title: 'Pressure is not a force', description: 'The classic mistake: $P = \\frac{F}{A}$, not $P = F$.', subject: 'Integrated Science', educationLevel: 'SHS', videoUrl: SAMPLE_VIDEOS.blaze, durationSec: 52, sourceKind: 'upload', moderationStatus: 'approved', reported: false, createdAt: daysAgoIso(7) },
    { id: 'reel_3', userId: 'user_kwame', title: 'Variables in Python', description: 'What really happens when you type `age = 17`.', subject: 'Elective ICT', educationLevel: 'SHS', videoUrl: SAMPLE_VIDEOS.escapes, durationSec: 58, sourceKind: 'upload', moderationStatus: 'approved', reported: false, createdAt: daysAgoIso(5) },
    { id: 'reel_4', userId: 'user_kwame', title: 'For loops explained', description: 'Iteration made simple with a real example.', subject: 'Elective ICT', educationLevel: 'UNIVERSITY', videoUrl: SAMPLE_VIDEOS.joyrides, durationSec: 63, sourceKind: 'classroom_clip', sourceLessonId: 'les_py2', moderationStatus: 'approved', reported: false, createdAt: daysAgoIso(3) },
    { id: 'reel_5', userId: 'user_akos', title: 'Remembering SI units', description: 'The metre, kilogram and second — and why they matter for WASSCE.', subject: 'Integrated Science', educationLevel: 'JHS', videoUrl: SAMPLE_VIDEOS.meltdown, durationSec: 40, sourceKind: 'classroom_clip', sourceLessonId: 'les_is1', moderationStatus: 'approved', reported: false, createdAt: daysAgoIso(2) },
    { id: 'reel_6', userId: 'user_kwame', title: 'Equilibrium vs. balance', description: 'Where supply meets demand in one minute.', subject: 'Economics', educationLevel: 'SHS', videoUrl: SAMPLE_VIDEOS.bbb, durationSec: 55, sourceKind: 'upload', moderationStatus: 'pending', reported: true, createdAt: daysAgoIso(1) },
  )
  db.reelComments.push(
    { id: uid('c'), reelId: 'reel_1', userId: 'user_kojo', body: 'This finally made it click for me. Thank you Auntie Akos!', createdAt: daysAgoIso(8), reported: false },
    { id: uid('c'), reelId: 'reel_3', userId: 'user_efua', body: 'Please do one on strings next 🙏', createdAt: daysAgoIso(4), reported: false },
  )

  // --- Engagement events (feed signals) ------------------------------------
  const viewerPool = ['user_kojo', 'user_ama', 'user_efua']
  const reelSubjects: Record<ID, string> = { reel_1: 'Mathematics (Core)', reel_2: 'Integrated Science', reel_3: 'Elective ICT', reel_4: 'Elective ICT', reel_5: 'Integrated Science', reel_6: 'Economics' }
  let en = 0
  for (const viewer of viewerPool) {
    for (const r of db.reels) {
      const count = Math.floor(Math.random() * 6) + 2
      for (let i = 0; i < count; i++) {
        const kind = Math.random()
        db.engagementEvents.push({
          id: uid('ev'), userId: viewer, targetType: 'reel', targetId: r.id,
          eventType: kind < 0.55 ? 'watch' : kind < 0.75 ? 'completion' : kind < 0.88 ? 'like' : 'share',
          weight: kind < 0.75 ? 15 + Math.random() * 60 : 1,
          createdAt: daysAgoIso(Math.floor(Math.random() * 10)),
        })
        en++
      }
    }
  }
  void en

  // --- Follows ----------------------------------------------------------------
  db.follows.push(
    { id: uid('f'), followerId: 'user_kojo', followingId: 'user_akos', followingKind: 'creator', createdAt: daysAgoIso(20) },
    { id: uid('f'), followerId: 'user_ama', followingId: 'user_akos', followingKind: 'creator', createdAt: daysAgoIso(15) },
    { id: uid('f'), followerId: 'user_efua', followingId: 'user_kwame', followingKind: 'creator', createdAt: daysAgoIso(9) },
    { id: uid('f'), followerId: 'user_kojo', followingId: 'user_akos', followingKind: 'long_form', createdAt: daysAgoIso(12) },
  )

  // --- Homework Q&A ------------------------------------------------------------
  db.qaQuestions.push(
    { id: 'qa_1', userId: 'user_kojo', title: 'Why is $\\sqrt{2}$ irrational?', bodyMarkdown: 'Our textbook says $\\sqrt{2}$ cannot be written as a fraction. Please explain why.', subject: 'Mathematics', educationLevel: 'SHS', status: 'answered', createdAt: daysAgoIso(6), reported: false },
    { id: 'qa_2', userId: 'user_ama', title: 'Balancing chemical equations', bodyMarkdown: 'How do I balance $H_2 + O_2 \\rightarrow H_2O$?', subject: 'Chemistry', educationLevel: 'JHS', status: 'open', createdAt: daysAgoIso(2), reported: false },
    { id: 'qa_3', userId: 'user_efua', title: 'Opportunity cost example', bodyMarkdown: 'Can someone give a simple everyday example of opportunity cost?', subject: 'Economics', educationLevel: 'SHS', status: 'answered', createdAt: daysAgoIso(4), reported: false },
  )
  db.qaAnswers.push(
    { id: 'qa_a1', questionId: 'qa_1', userId: 'user_akos', bodyMarkdown: 'Assume $\\sqrt{2} = \\frac{p}{q}$ in lowest terms. Then $p^2 = 2q^2$, so $p$ is even. Writing $p = 2k$ gives $q^2 = 2k^2$, so $q$ is even too — a contradiction, since $\\frac{p}{q}$ was in lowest terms.', isTeacherAnswer: true, verified: true, upvotes: ['user_kojo', 'user_ama'], createdAt: daysAgoIso(5) },
    { id: 'qa_a2', questionId: 'qa_3', userId: 'user_kwame', bodyMarkdown: 'If you spend GH₵20 on data, the opportunity cost is the 20 pieces of koko you could not buy. Whatever you gave up is the cost.', isTeacherAnswer: false, verified: false, upvotes: [], createdAt: daysAgoIso(3) },
  )

  // --- Long-form posts ---------------------------------------------------------
  db.posts.push(
    { id: 'post_1', userId: 'user_akos', title: 'How I help my students turn a C6 in Maths into an A1', bodyMarkdown: 'Every year I see the same story: hardworking students stuck at C6. Here is the system I use...\n\n## 1. Past questions first\n> Do not read the textbook cover to cover. Start with the WASSCE paper.\n\n## 2. Error journal\nKeep a list of every mistake. The topics on that list are your real syllabus.\n\n## 3. Speed drills\nCore Maths rewards speed. Time every practice paper.\n\nGood luck, skuuldents. Akwaaba.', coverImageUrl: undefined, visibility: 'public', tags: ['WASSCE', 'Maths', 'study tips'], status: 'published', createdAt: daysAgoIso(9), updatedAt: daysAgoIso(9), reported: false },
    { id: 'post_2', userId: 'user_kwame', title: 'Learning to code in Ghana without an internet connection', bodyMarkdown: 'You can learn programming with paper, a pen and the Python docs saved once. Here is my toolkit...\n\n- Download the official Python tutorial as PDF\n- Use a text editor that works offline\n- Practice on a phone with a Bluetooth keyboard', coverImageUrl: undefined, visibility: 'public', tags: ['programming', 'ICT'], status: 'published', createdAt: daysAgoIso(4), updatedAt: daysAgoIso(4), reported: false },
  )
  db.postSubscriptions.push({ id: uid('ps'), subscriberId: 'user_kojo', authorId: 'user_akos', createdAt: daysAgoIso(8) })

  // --- Research -----------------------------------------------------------------
  db.projects.push(
    { id: 'proj_1', userId: 'user_kojo', title: 'Impact of Mobile Money on Small Traders in Kumasi', level: 'UNIVERSITY', kind: 'research_paper', status: 'in_progress', memberIds: ['user_kojo'], createdAt: daysAgoIso(20), updatedAt: daysAgoIso(1) },
    { id: 'proj_2', userId: 'user_ama', title: 'SBA: Water Conservation at Dechi', level: 'JHS', kind: 'sba', status: 'draft', memberIds: ['user_ama'], createdAt: daysAgoIso(8), updatedAt: daysAgoIso(8) },
  )
  db.sources.push(
    { id: 'src_1', projectId: 'proj_1', title: 'Mobile money, inclusive digital finance in Ghana', authors: 'Coffie, R. & Boateng, R.', url: undefined, citationStyle: 'APA', notes: 'Covers adoption rates in Ashanti region.', createdAt: daysAgoIso(18) },
    { id: 'src_2', projectId: 'proj_1', title: 'Bank of Ghana Payments Systems Report', authors: 'Bank of Ghana', url: undefined, citationStyle: 'APA', notes: 'Official transaction volumes.', createdAt: daysAgoIso(15) },
  )
  db.outlineItems.push(
    { id: 'ol_1', projectId: 'proj_1', title: 'Introduction', order: 1, notes: 'Background on mobile money growth since 2018.' },
    { id: 'ol_2', projectId: 'proj_1', title: 'Literature Review', order: 2, notes: 'Coffie & Boateng; BoG reports.' },
    { id: 'ol_3', projectId: 'proj_1', title: 'Methodology', order: 3, notes: 'Survey of 100 traders in Kumasi Central Market.' },
  )
  db.archive.push(
    { id: 'arch_1', title: 'Small-Scale Tomato Farming in the Greater Accra Region', level: 'SHS', kind: 'project_work', subject: 'Agricultural Science', schoolName: 'Achimota School', year: '2024', authorName: 'A. Boateng', abstractMarkdown: 'A field study of tomato farming economics, yields and market access in the Greater Accra Region.', moderationStatus: 'published', createdAt: daysAgoIso(300) },
    { id: 'arch_2', title: 'Determinants of WASSCE Performance in Rural Upper West', level: 'UNIVERSITY', kind: 'thesis', subject: 'Education', schoolName: 'University of Ghana', year: '2023', authorName: 'P. Ndebugre', abstractMarkdown: 'A mixed-methods thesis examining teacher quality, infrastructure and parental involvement.', moderationStatus: 'published', createdAt: daysAgoIso(500) },
  )

  // --- Tests ---------------------------------------------------------------------
  db.tests.push(
    { id: 'test_bece_math', title: 'BECE Mathematics (Objective)', examType: 'BECE', subject: 'Mathematics', educationLevel: 'JHS', kind: 'objective', durationMinutes: 60, questionCount: 4, creatorId: 'user_auntie', isPublic: true, reviewStatus: 'approved', createdAt: daysAgoIso(100) },
    { id: 'test_wasce_core', title: 'WASSCE Core Maths — Algebra Section', examType: 'WASSCE', subject: 'Mathematics (Core)', educationLevel: 'SHS', kind: 'mixed', durationMinutes: 90, questionCount: 4, creatorId: 'user_auntie', isPublic: true, reviewStatus: 'approved', createdAt: daysAgoIso(100) },
    { id: 'test_classroom_econ', title: 'Demand & Supply Quiz', examType: 'CLASSROOM', subject: 'Economics', educationLevel: 'SHS', kind: 'objective', durationMinutes: 30, questionCount: 3, creatorId: 'user_akos', classroomId: 'class_maths', isPublic: true, reviewStatus: 'approved', createdAt: daysAgoIso(45) },
  )
  db.testQuestions.push(
    { id: 'tq1', testId: 'test_bece_math', order: 1, questionMarkdown: 'Simplify $3x + 2y - x + 4y$', options: ['$2x + 6y$', '$4x + 6y$', '$2x - 6y$', '$3x + 2y$'], correctAnswer: '$2x + 6y$', solutionMarkdown: 'Group like terms: $(3x - x) + (2y + 4y) = 2x + 6y$.', marks: 1, kind: 'objective' },
    { id: 'tq2', testId: 'test_bece_math', order: 2, questionMarkdown: 'What is $\\frac{2}{5} \\times \\frac{15}{4}$?', options: ['$\\frac{3}{2}$', '$\\frac{5}{3}$', '$\\frac{30}{20}$', '$\\frac{1}{2}$'], correctAnswer: '$\\frac{3}{2}$', solutionMarkdown: 'Cancel 5 and 15: $\\frac{2}{5} \\times \\frac{15}{4} = \\frac{2 \\times 3}{4} = \\frac{3}{2}$.', marks: 1, kind: 'objective' },
    { id: 'tq3', testId: 'test_bece_math', order: 3, questionMarkdown: 'The mean of 4, 6, 10 and $x$ is 8. Find $x$.', options: ['10', '12', '14', '8'], correctAnswer: '12', solutionMarkdown: '$\\frac{4+6+10+x}{4} = 8 \\Rightarrow 20 + x = 32 \\Rightarrow x = 12$.', marks: 1, kind: 'objective' },
    { id: 'tq4', testId: 'test_bece_math', order: 4, questionMarkdown: 'Solve $2x + 3 = 11$', options: ['3', '4', '5', '7'], correctAnswer: '4', solutionMarkdown: '$2x = 8 \\Rightarrow x = 4$.', marks: 1, kind: 'objective' },
    { id: 'tq5', testId: 'test_wasce_core', order: 1, questionMarkdown: 'Express $\\frac{2 - \\sqrt{3}}{2 + \\sqrt{3}}$ in the form $a + b\\sqrt{3}$.', options: undefined, correctAnswer: '$7 - 4\\sqrt{3}$', solutionMarkdown: 'Rationalise the denominator: $\\frac{(2 - \\sqrt{3})^2}{4 - 3} = 4 - 4\\sqrt{3} + 3 = 7 - 4\\sqrt{3}$.', marks: 4, kind: 'theory' },
    { id: 'tq6', testId: 'test_wasce_core', order: 2, questionMarkdown: 'If $f(x) = 2x^2 - 3x + 1$, find $f(2)$.', options: undefined, correctAnswer: '3', solutionMarkdown: '$f(2) = 2(4) - 6 + 1 = 3$.', marks: 3, kind: 'theory' },
    { id: 'tq7', testId: 'test_wasce_core', order: 3, questionMarkdown: 'A die is tossed once. Find the probability of scoring a prime number.', options: undefined, correctAnswer: '$\\frac{1}{2}$', solutionMarkdown: 'Prime outcomes {2,3,5} out of 6: $\\frac{3}{6} = \\frac{1}{2}$.', marks: 2, kind: 'theory' },
    { id: 'tq8', testId: 'test_wasce_core', order: 4, questionMarkdown: 'Simplify $\\log_2 8 + \\log_2 16$.', options: undefined, correctAnswer: '7', solutionMarkdown: '$3 + 4 = 7$.', marks: 2, kind: 'theory' },
    { id: 'tq9', testId: 'test_classroom_econ', order: 1, questionMarkdown: 'An increase in the price of yam leads to a fall in quantity demanded. This illustrates:', options: ['The law of demand', 'The law of supply', 'Elasticity', 'Consumer surplus'], correctAnswer: 'The law of demand', solutionMarkdown: 'The law of demand states price and quantity demanded move in opposite directions.', marks: 1, kind: 'objective' },
    { id: 'tq10', testId: 'test_classroom_econ', order: 2, questionMarkdown: 'Equilibrium price occurs where:', options: ['Demand = Supply', 'Demand > Supply', 'Supply > Demand', 'Price is lowest'], correctAnswer: 'Demand = Supply', marks: 1, kind: 'objective' },
    { id: 'tq11', testId: 'test_classroom_econ', order: 3, questionMarkdown: 'Which factor shifts the demand curve?', options: ['Income', 'Cost of production', 'Technology', 'Taxes'], correctAnswer: 'Income', marks: 1, kind: 'objective' },
  )

  // --- Competitions ---------------------------------------------------------------
  db.competitions.push(
    { id: 'comp_1', title: 'NSMQ-Style Prep: Ashanti Region Schools', mode: 'async', status: 'open', level: 'SHS', startAt: daysAgoIso(2), endAt: daysAheadIso(9), roundDurationMinutes: 90, questionBankTestIds: ['test_wasce_core'], schools: ['sch_achimota', 'sch_prempeh'], createdAt: daysAgoIso(5), creatorId: 'user_auntie' },
    { id: 'comp_2', title: 'National Junior Science & Maths League', mode: 'live', status: 'scheduled', level: 'JHS', startAt: daysAheadIso(14), endAt: daysAheadIso(14), roundDurationMinutes: 45, questionBankTestIds: ['test_bece_math'], schools: ['sch_dechi'], createdAt: daysAgoIso(3), creatorId: 'user_auntie' },
  )
  db.competitionEntries.push({ id: uid('ce'), competitionId: 'comp_1', schoolId: 'sch_achimota', score: 72, answeredQuestions: ['tq5', 'tq6', 'tq7'], submittedAt: daysAgoIso(1), createdAt: daysAgoIso(1) })
  db.leaderboards.push(
    { id: uid('lb'), scope: 'school', schoolId: 'sch_achimota', metric: 'overall', score: 1840, period: 'all-time', updatedAt: daysAgoIso(1) },
    { id: uid('lb'), scope: 'school', schoolId: 'sch_prempeh', metric: 'overall', score: 1710, period: 'all-time', updatedAt: daysAgoIso(1) },
    { id: uid('lb'), scope: 'school', schoolId: 'sch_dechi', metric: 'overall', score: 640, period: 'all-time', updatedAt: daysAgoIso(1) },
    { id: uid('lb'), scope: 'individual', userId: 'user_akos', metric: 'overall', score: 4120, period: 'all-time', updatedAt: daysAgoIso(1) },
    { id: uid('lb'), scope: 'individual', userId: 'user_kwame', metric: 'overall', score: 2980, period: 'all-time', updatedAt: daysAgoIso(1) },
    { id: uid('lb'), scope: 'individual', userId: 'user_kojo', metric: 'overall', score: 1140, period: 'all-time', updatedAt: daysAgoIso(1) },
  )

  // --- News & events ---------------------------------------------------------------
  db.news.push(
    { id: 'news_1', title: 'WAEC releases 2026 WASSCE registration timeline', bodyMarkdown: 'School candidates register via their schools between **October and December**. Private candidates use the online portal.', category: 'exam_board', isPinned: true, createdAt: daysAgoIso(3), createdByUserId: 'user_auntie' },
    { id: 'news_2', title: 'GES announces revised academic calendar for SHS', bodyMarkdown: 'Term 1 of the 2026/2027 year begins **September 14, 2026** for all public senior high schools.', category: 'exam_board', isPinned: false, createdAt: daysAgoIso(1), createdByUserId: 'user_auntie' },
    { id: 'news_3', title: 'NSMQ 2026 qualifiers: dates announced', bodyMarkdown: 'Regional qualifiers begin in November. Schools that qualify will be contacted by the organisers.', category: 'competition', isPinned: false, createdAt: daysAgoIso(4), createdByUserId: 'user_auntie' },
  )
  db.events.push(
    { id: 'ev_1', title: 'WASSCE Mock Revision — Core Maths Live', description: 'Auntie Akos walks through 2019-2024 Core Maths papers live with whiteboard.', startsAt: daysAheadIso(3), endsAt: daysAheadIso(3), kind: 'live_class', createdAt: daysAgoIso(6), reminderSent: false },
    { id: 'ev_2', title: 'NSMQ-Style Prep: Ashanti Region — closes', description: 'Deadline for schools to submit their team answers.', startsAt: daysAheadIso(9), endsAt: daysAheadIso(9), kind: 'competition', createdAt: daysAgoIso(5), reminderSent: false },
    { id: 'ev_3', title: 'Scholarship deadline: Masters (MSc) Finance — UCC', description: 'University of Cape Coast scholarship applications close.', startsAt: daysAheadIso(20), endsAt: daysAheadIso(20), kind: 'exam_deadline', createdAt: daysAgoIso(4), reminderSent: false },
  )

  // --- Marketplace -------------------------------------------------------------------
  db.marketplace.push(
    { id: 'item_textbook_1', kind: 'textbook', title: 'Core Mathematics for WASSCE (Full Notes)', description: 'Complete Core Maths notes with 500+ practice questions and solutions.', priceCedis: 0, sellerKind: 'platform', moderationStatus: 'approved', createdAt: daysAgoIso(90) },
    { id: 'item_textbook_2', kind: 'textbook', title: 'Elective Mathematics — Past Questions with Worked Solutions', description: 'Every WASSCE Elective Maths paper from 2010 with step-by-step solutions.', priceCedis: 25, sellerKind: 'platform', moderationStatus: 'approved', createdAt: daysAgoIso(80) },
    { id: 'item_textbook_3', kind: 'textbook', title: 'Introduction to Programming (Python) — Textbook', description: 'The full companion textbook to the Intro to Programming course.', priceCedis: 15, sellerKind: 'teacher', sellerId: 'user_kwame', moderationStatus: 'approved', createdAt: daysAgoIso(60) },
    { id: 'item_merch_1', kind: 'merch', title: 'Achimota School Hoodie', description: 'Official navy blue hoodie with the Achimota crest.', priceCedis: 120, schoolId: 'sch_achimota', sellerKind: 'school', moderationStatus: 'approved', createdAt: daysAgoIso(30) },
    { id: 'item_merch_2', kind: 'merch', title: 'Achimota School Cap', description: 'Embroidered cap, one size fits all.', priceCedis: 45, schoolId: 'sch_achimota', sellerKind: 'school', moderationStatus: 'approved', createdAt: daysAgoIso(25) },
  )
  db.library.push({ id: uid('lib'), userId: 'user_kojo', itemId: 'item_textbook_1', purchasedAt: daysAgoIso(20) })

  // --- Subscriptions / ledger / payouts / creator scores -------------------------
  db.subscriptions.push(
    { id: uid('sub'), userId: 'user_kojo', status: 'active', period: 'monthly', priceCedis: 15, startedAt: daysAgoIso(20), nextBillingAt: daysAheadIso(10), providerRef: 'mock_sub_1', createdAt: daysAgoIso(20) },
    { id: uid('sub'), userId: 'user_akos', status: 'active', period: 'monthly', priceCedis: 15, startedAt: daysAgoIso(60), nextBillingAt: daysAheadIso(20), providerRef: 'mock_sub_2', createdAt: daysAgoIso(60) },
    { id: uid('sub'), userId: 'user_auntie', status: 'active', period: 'yearly', priceCedis: 150, startedAt: daysAgoIso(200), nextBillingAt: daysAheadIso(160), providerRef: 'mock_sub_0', createdAt: daysAgoIso(200) },
  )
  db.ledger.push(
    { id: uid('le'), type: 'purchase', userId: 'user_kojo', amountCedis: -15, referenceId: 'item_textbook_3', note: 'Intro to Programming (Python) — Textbook', createdAt: daysAgoIso(20) },
    { id: uid('le'), type: 'subscription', userId: 'user_kojo', amountCedis: -15, referenceId: undefined, note: 'Skuul monthly subscription', createdAt: daysAgoIso(20) },
    { id: uid('le'), type: 'creator_fund_allocation', userId: 'user_akos', amountCedis: 84.5, referenceId: 'score_0826', note: 'Creator fund allocation (Aug 2026)', createdAt: daysAgoIso(2) },
    { id: uid('le'), type: 'creator_fund_allocation', userId: 'user_kwame', amountCedis: 40, referenceId: 'score_0826', note: 'Creator fund allocation (Aug 2026)', createdAt: daysAgoIso(2) },
  )
  db.creatorScores.push(
    { id: 'score_0826', userId: 'user_akos', period: '2026-08', views: 4820, watchMinutes: 1820, likes: 640, shares: 210, enrollments: 18, score: 9840, allocatedCedis: 84.5, createdAt: daysAgoIso(2) },
    { id: 'score_0826b', userId: 'user_kwame', period: '2026-08', views: 2100, watchMinutes: 900, likes: 300, shares: 95, enrollments: 9, score: 4680, allocatedCedis: 40, createdAt: daysAgoIso(2) },
  )
  db.payouts.push(
    { id: 'payout_1', userId: 'user_akos', amountCedis: 120, momoNumber: '0244000001', momoProvider: 'mtn', status: 'pending', createdAt: daysAgoIso(1) },
  )

  // --- Teacher verifications / guardian consents --------------------------------
  db.teacherVerifications.push(
    { id: uid('tv'), userId: 'user_akos', tier: 'school_vouched', statement: 'Teaching Core Maths & Integrated Science to WASSCE candidates', schoolId: 'sch_achimota', status: 'approved', createdAt: daysAgoIso(190), reviewedAt: daysAgoIso(185) },
  )
  db.guardianConsents.push(
    { id: uid('gc'), userId: 'user_ama', guardianName: 'Mama Comfort Owusu', guardianPhone: '0244000003', status: 'granted', consentedAt: daysAgoIso(25), createdAt: daysAgoIso(30) },
  )

  // --- Reports ----------------------------------------------------------------------
  db.reports.push(
    { id: 'report_1', reporterId: 'user_kojo', targetType: 'reel', targetId: 'reel_6', reason: 'Possible misinformation in the equilibrium explanation', status: 'open', createdAt: daysAgoIso(1) },
  )

  // --- Notifications ----------------------------------------------------------------
  db.notifications.push(
    { id: uid('n'), userId: 'user_kojo', kind: 'new_answer', title: 'Your question got an answer', body: 'Auntie Akos answered "Why is √2 irrational?"', read: false, createdAt: daysAgoIso(5) },
    { id: uid('n'), userId: 'user_kojo', kind: 'new_post', title: 'New post from Auntie Akos', body: 'How I help my students turn a C6 in Maths into an A1', read: false, createdAt: daysAgoIso(9) },
    { id: uid('n'), userId: 'user_efua', kind: 'guardian_consent', title: 'Guardian consent needed', body: 'Papa Boateng, please confirm consent for Efua', read: false, createdAt: daysAgoIso(15) },
    { id: uid('n'), userId: 'user_ama', kind: 'event_reminder', title: 'Upcoming event', body: 'WASSCE Mock Revision — Core Maths Live starts in 3 days', read: true, createdAt: daysAgoIso(2) },
  )

  // --- Transcripts --------------------------------------------------------------------
  db.transcripts.push(
    { id: 'transcript_cm1', videoId: 'les_cm1', videoKind: 'lesson', language: 'en', status: 'ready', createdAt: daysAgoIso(140), segments: [
      { startSec: 0, endSec: 14, text: 'Hello skuuldents, welcome back to Core Maths booster.' },
      { startSec: 14, endSec: 40, text: 'Today we are factorising quadratic equations like x squared minus five x plus six equals zero.' },
      { startSec: 40, endSec: 80, text: 'We look for two numbers that multiply to give six and add to give negative five.' },
      { startSec: 80, endSec: 130, text: 'Those numbers are negative two and negative three. So we write x minus two times x minus three.' },
      { startSec: 130, endSec: 165, text: 'Setting each bracket to zero gives x equals two or x equals three.' },
      { startSec: 165, endSec: 180, text: 'Practice this with the questions in the test section. See you next lesson.' },
    ] },
    { id: 'transcript_cm2', videoId: 'les_cm2', videoKind: 'lesson', language: 'en', status: 'ready', createdAt: daysAgoIso(140), segments: [
      { startSec: 0, endSec: 12, text: 'When factorisation is hard, we use the quadratic formula.' },
      { startSec: 12, endSec: 60, text: 'The formula is x equals negative b plus or minus the square root of b squared minus four a c, all over two a.' },
      { startSec: 60, endSec: 120, text: 'For x squared plus four x minus twenty one equals zero, a is one, b is four, c is negative twenty one.' },
    ] },
  )

  // --- Live sessions (one seeded ended, recorded to a lesson) -------------------------
  db.liveSessions.push({
    id: 'live_1', classroomId: 'class_maths', teacherId: 'user_akos', title: 'Algebra Marathon — live revision',
    isPublic: true, status: 'ended', startedAt: daysAgoIso(1), endedAt: daysAgoIso(1, 3),
    viewerCount: 42, videoUrl: SAMPLE_VIDEOS.bbb, recordingLessonId: undefined, whiteboardSnapshots: [],
  })

  // --- Audit log -----------------------------------------------------------------------
  db.auditLog.push(
    { id: uid('al'), actorUserId: 'user_auntie', action: 'school.claim.approve', targetType: 'school', targetId: 'sch_achimota', detail: 'Approved Achimota claim (official email domain)', createdAt: daysAgoIso(169) },
  )

  // --- School join application (one pending, one accepted) ------------------------------
  db.joinApplications.push(
    { id: uid('ja'), schoolId: 'sch_achimota', userId: 'user_kojo', status: 'accepted', createdAt: daysAgoIso(35), reviewedAt: daysAgoIso(34) },
    { id: uid('ja'), schoolId: 'sch_prempeh', userId: 'user_efua', status: 'pending', createdAt: daysAgoIso(2) },
  )

  // --- Clubs ----------------------------------------------------------------------------
  db.clubs.push(
    { id: 'club_debate', name: 'Ghana Debate Network', description: 'For skuuldents who love debating — practice motions, share tips, prep for school debates.', creatorId: 'user_kojo', schoolId: 'sch_ug', affiliationStatus: 'school_approved', createdAt: daysAgoIso(50) },
    { id: 'club_coding', name: 'Young Coders Ghana', description: 'Learn to code together — Python, web dev, and fun build projects.', creatorId: 'user_kwame', schoolId: 'sch_community', affiliationStatus: 'pending_school_approval', createdAt: daysAgoIso(20) },
  )
  db.clubMemberships.push(
    { id: uid('cm'), clubId: 'club_debate', userId: 'user_kojo', role: 'admin', joinedAt: daysAgoIso(50) },
    { id: uid('cm'), clubId: 'club_debate', userId: 'user_ama', role: 'member', joinedAt: daysAgoIso(20) },
    { id: uid('cm'), clubId: 'club_coding', userId: 'user_kwame', role: 'admin', joinedAt: daysAgoIso(20) },
    { id: uid('cm'), clubId: 'club_coding', userId: 'user_kojo', role: 'member', joinedAt: daysAgoIso(15) },
  )
  db.clubPosts.push(
    { id: uid('cp'), clubId: 'club_debate', userId: 'user_kojo', body: 'Motion for our Friday session: "Social media does more harm than good to students." Come prepared!', createdAt: daysAgoIso(3) },
    { id: uid('cp'), clubId: 'club_coding', userId: 'user_kwame', body: 'This week we are building a simple calculator in Python. Join the call on Saturday.', createdAt: daysAgoIso(1) },
  )
}

// ------------------------------- PROVIDER -------------------------------------

export class LocalProvider implements DataProvider {
  readonly kind = 'local' as const
  private db: LocalDB

  constructor() {
    this.db = loadDB()
  }

  private save() {
    persist(this.db)
  }

  private getUser(userId: ID): User | undefined {
    return this.db.users.find((u) => u.id === userId)
  }

  private audit(actorId: ID, action: string, targetType?: string, targetId?: ID, detail?: string) {
    this.db.auditLog.push({ id: uid('al'), actorUserId: actorId, action, targetType, targetId, detail, createdAt: nowIso() })
    this.save()
  }

  private notify(userId: ID, kind: AppNotification['kind'], title: string, body: string) {
    this.db.notifications.push({ id: uid('n'), userId, kind, title, body, read: false, createdAt: nowIso() })
    this.save()
  }

  private addLedger(userId: ID, type: LedgerEntry['type'], amountCedis: number, note: string, referenceId?: ID) {
    this.db.ledger.push({ id: uid('le'), type, userId, amountCedis, note, referenceId, createdAt: nowIso() })
    this.save()
  }

  // ============================= AUTH =======================================

  async registerBasic(input: SignupBasicInput) {
    if (!isEmail(input.email)) return err('A valid email is required')
    if (this.db.users.some((u) => u.email.toLowerCase() === input.email.toLowerCase())) return err('An account with this email already exists')
    if (input.password.length < 8) return err('Password must be at least 8 characters')

    const userId = uid('user')
    const user: User = {
      id: userId, email: input.email, phone: input.phone ?? '', displayName: input.displayName.trim(),
      role: 'skuuldent', createdAt: nowIso(), updatedAt: nowIso(),
      educationLevel: 'OTHER', schoolId: undefined, schoolName: undefined, program: undefined,
      dob: undefined, requiresGuardian: false, guardian: undefined, guardianConsentStatus: 'not_required',
      teacherVerificationTier: 'none', payoutBalanceLimitCedis: 0, payoutBalance: 0,
      contentReviewPriority: 'normal', onboarded: false, emailVerified: false, subscribed: false,
      locale: 'en', isAnonymous: false, defaultRole: 'user', roles: ['user'], metadata: {},
      phoneNumber: input.phone ?? null, phoneNumberVerified: false, activeMfaType: null, disabled: false,
    }
    this.db.users.push(user)
    this.db.pwHashes[userId] = '' // set at verify (hash set below)
    const code = String(Math.floor(100000 + Math.random() * 900000))
    this.db.emailCodes[userId] = { code, expiresAt: Date.now() + 15 * 60 * 1000 }
    this.db.verificationStatus[userId] = { emailVerified: false, fullyOnboarded: false }
    this.save()
    // In local mode the verification code is surfaced in a demo toast/inbox.
    // eslint-disable-next-line no-console
    console.info(`[Skuul local] Email verification code for ${input.email}: ${code}`)
    return ok({ userId, emailVerified: false })
  }

  async resendVerification(userId: ID) {
    const code = String(Math.floor(100000 + Math.random() * 900000))
    this.db.emailCodes[userId] = { code, expiresAt: Date.now() + 15 * 60 * 1000 }
    this.save()
    // eslint-disable-next-line no-console
    console.info(`[Skuul local] New verification code: ${code}`)
    return ok({ ok: true })
  }

  async verifyEmail(userId: ID, code: string) {
    const entry = this.db.emailCodes[userId]
    if (!entry) return err('No verification pending')
    if (entry.expiresAt < Date.now()) return err('Code expired — request a new one')
    if (entry.code !== code.trim()) return err('Incorrect code')
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    this.db.verificationStatus[userId] = { ...this.db.verificationStatus[userId], emailVerified: true }
    this.db.pwHashes[userId] = await hash(this.db.pwHashes[userId] === '' ? 'TempPlaceholder!' : this.db.pwHashes[userId])
    delete this.db.emailCodes[userId]
    this.save()
    return ok({ ok: true })
  }

  async login(email: string, password: string) {
    const user = this.db.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase())
    if (!user) return err('Incorrect email or password')
    const status = this.db.verificationStatus[user.id]
    if (status && !status.emailVerified) return err('Please verify your email first')
    const hashPw = await hash(password)
    if (this.db.pwHashes[user.id] !== hashPw) return err('Incorrect email or password')
    if (this.db.suspended[user.id]) return err('This account is suspended. Contact support.')
    return ok({ authUserId: user.id, user })
  }

  async logout() {}

  async requestPasswordReset(email: string) {
    const user = this.db.users.find((u) => u.email.toLowerCase() === email.toLowerCase())
    if (user) {
      const token = uid('rt')
      this.db.resetTokens[token] = { userId: user.id, expiresAt: Date.now() + 30 * 60 * 1000 }
      this.save()
      // eslint-disable-next-line no-console
      console.info(`[Skuul local] Reset token: ${token}`)
    }
    return ok({ ok: true })
  }

  async resetPassword(email: string, token: string, newPassword: string) {
    const entry = this.db.resetTokens[token]
    if (!entry || entry.expiresAt < Date.now()) return err('Invalid or expired token')
    const user = this.getUser(entry.userId)
    if (!user || user.email.toLowerCase() !== email.toLowerCase()) return err('Email does not match')
    if (newPassword.length < 8) return err('Password must be at least 8 characters')
    this.db.pwHashes[user.id] = await hash(newPassword)
    delete this.db.resetTokens[token]
    this.save()
    return ok({ ok: true })
  }

  async getSession() {
    return err('No active session')
  }

  async completeEducationProfile(userId: ID, input: EducationProfileInput) {
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    const dob = input.dob
    let requiresGuardian = false
    let guardianStatus: User['guardianConsentStatus'] = 'not_required'
    if (dob) {
      const age = (Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 3600000)
      const threshold = Number(import.meta.env.VITE_GUARDIAN_AGE_THRESHOLD ?? 18)
      if (age < threshold) {
        requiresGuardian = true
        guardianStatus = 'pending'
      }
    }
    const patch: Partial<User> = {
      educationLevel: input.educationLevel,
      schoolId: input.schoolId,
      schoolName: input.schoolName,
      program: input.program,
      dob,
      requiresGuardian,
      guardian: requiresGuardian ? input.guardian : undefined,
      guardianConsentStatus: guardianStatus,
      updatedAt: nowIso(),
    }
    Object.assign(user, patch)
    if (requiresGuardian && input.guardian) {
      this.db.guardianConsents.push({ id: uid('gc'), userId, guardianName: input.guardian.name, guardianPhone: input.guardian.phone, status: 'pending', createdAt: nowIso() })
    }
    if (!requiresGuardian) user.onboarded = true
    this.save()
    return ok({ ...user })
  }

  async submitTeacherVerification(userId: ID, input: TeacherVerificationInput) {
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    user.teacherVerificationTier = 'self_attested'
    user.teacherVerificationReason = input.statement
    user.contentReviewPriority = 'low'
    user.payoutBalanceLimitCedis = 200 // probationary cap
    user.role = 'teacher'
    user.onboarded = true
    user.updatedAt = nowIso()
    this.db.teacherVerifications.push({ id: uid('tv'), userId, tier: 'self_attested', statement: input.statement, schoolId: input.schoolId, status: 'approved', createdAt: nowIso() })
    this.save()
    this.notify(userId, 'teacher_verified', 'You are now a teacher', 'Your classroom can go live. Welcome to the teaching family!')
    return ok({ ...user })
  }

  async submitGuardianConsent(userId: ID, guardianName: string, guardianPhone: string) {
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    user.guardian = { name: guardianName, phone: guardianPhone }
    user.guardianConsentStatus = 'pending'
    this.db.guardianConsents.push({ id: uid('gc'), userId, guardianName, guardianPhone, status: 'pending', createdAt: nowIso() })
    this.save()
    return ok({ ...user })
  }

  // ============================ PROFILE =====================================

  async getProfile(userId: ID) {
    const user = this.getUser(userId)
    return user ? ok({ ...user }) : err('Account not found')
  }

  async updateProfile(userId: ID, patch: Partial<User>) {
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    Object.assign(user, patch, { updatedAt: nowIso() })
    this.save()
    return ok({ ...user })
  }

  async searchUsers(query: string) {
    const q = query.toLowerCase()
    return ok(this.db.users.filter((u) => u.displayName.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)).map((u) => ({ ...u })))
  }

  async listNotifications(userId: ID) {
    return ok(this.db.notifications.filter((n) => n.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async markNotificationRead(userId: ID, notificationId: ID) {
    const n = this.db.notifications.find((x) => x.id === notificationId && x.userId === userId)
    if (n) n.read = true
    this.save()
    return ok({ ok: true })
  }

  // ============================ SCHOOLS ======================================

  async listSchools() {
    return ok([...this.db.schools])
  }

  async getSchool(id: ID) {
    const s = this.db.schools.find((x) => x.id === id)
    return s ? ok({ ...s }) : err('School not found')
  }

  async createSchool(creatorId: ID, input: Partial<School>) {
    const school: School = {
      id: uid('sch'), name: input.name ?? 'Unnamed school', shortName: input.shortName,
      levels: input.levels ?? ['OTHER'], city: input.city, region: input.region,
      verificationTier: 'community', officialBadge: false, logoUrl: input.logoUrl,
      description: input.description, adminUserId: creatorId, merchEnabled: false, createdAt: nowIso(),
    }
    this.db.schools.push(school)
    this.save()
    this.audit(creatorId, 'school.create', 'school', school.id)
    return ok({ ...school })
  }

  async requestSchoolClaim(claimantId: ID, schoolId: ID, evidenceType: string, proofNote: string) {
    const claim: SchoolClaim = { id: uid('claim'), schoolId, claimantUserId: claimantId, evidenceType: evidenceType as SchoolClaim['evidenceType'], proofNote, status: 'pending', createdAt: nowIso() }
    this.db.schoolClaims.push(claim)
    this.save()
    return ok({ ...claim })
  }

  async listSchoolClaims(status?: string) {
    return ok(this.db.schoolClaims.filter((c) => (status ? c.status === status : true)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async reviewSchoolClaim(claimId: ID, approve: boolean, reviewerId: ID) {
    const claim = this.db.schoolClaims.find((c) => c.id === claimId)
    if (!claim) return err('Claim not found')
    claim.status = approve ? 'approved' : 'rejected'
    claim.reviewedAt = nowIso()
    if (approve) {
      const school = this.db.schools.find((s) => s.id === claim.schoolId)
      if (school) {
        school.adminUserId = claim.claimantUserId
        school.verificationTier = claim.evidenceType === 'official_email' || claim.evidenceType === 'document' ? 'official' : 'community'
        school.officialBadge = school.verificationTier === 'official'
        const admin = this.getUser(claim.claimantUserId)
        if (admin) admin.role = 'school_admin'
      }
      this.notify(claim.claimantUserId, 'guardian_consent', 'Your school claim was approved', `You are now the school admin for ${school?.name ?? 'your school'}.`)
    }
    this.audit(reviewerId, 'school.claim.review', 'school_claim', claim.id, approve ? 'approved' : 'rejected')
    this.save()
    return ok({ ...claim })
  }

  async applyToJoinSchool(userId: ID, schoolId: ID) {
    const existing = this.db.joinApplications.find((a) => a.userId === userId && a.schoolId === schoolId && a.status === 'pending')
    if (existing) return err('Application already pending')
    const app: SchoolJoinApplication = { id: uid('ja'), schoolId, userId, status: 'pending', createdAt: nowIso() }
    this.db.joinApplications.push(app)
    this.save()
    return ok({ ...app })
  }

  async listJoinApplications(schoolId?: ID, status?: string) {
    return ok(this.db.joinApplications.filter((a) => (schoolId ? a.schoolId === schoolId : true) && (status ? a.status === status : true)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async reviewJoinApplication(applicationId: ID, accept: boolean, reviewerId: ID) {
    const app = this.db.joinApplications.find((a) => a.id === applicationId)
    if (!app) return err('Application not found')
    app.status = accept ? 'accepted' : 'rejected'
    app.reviewedAt = nowIso()
    if (accept) {
      const user = this.getUser(app.userId)
      const school = this.db.schools.find((s) => s.id === app.schoolId)
      if (user && school) {
        user.schoolId = school.id
        user.schoolName = school.name
      }
      this.notify(app.userId, 'classroom_enrollment', 'You joined a school', `Your application to ${school?.name ?? 'the school'} was accepted. Akwaaba!`)
    }
    this.audit(reviewerId, 'school.join.review', 'school_join_application', app.id, accept ? 'accepted' : 'rejected')
    this.save()
    return ok({ ...app })
  }

  async listMySchoolApplications(userId: ID) {
    return ok(this.db.joinApplications.filter((a) => a.userId === userId))
  }

  async setSchoolAdmin(schoolId: ID, userId: ID, actorId: ID) {
    const school = this.db.schools.find((s) => s.id === schoolId)
    if (!school) return err('School not found')
    school.adminUserId = userId
    const user = this.getUser(userId)
    if (user) user.role = 'school_admin'
    this.audit(actorId, 'school.admin.set', 'school', schoolId, userId)
    this.save()
    return ok({ ...school })
  }

  async promoteSchoolTier(schoolId: ID, tier: 'none' | 'community' | 'official', actorId: ID) {
    const school = this.db.schools.find((s) => s.id === schoolId)
    if (!school) return err('School not found')
    school.verificationTier = tier
    school.officialBadge = tier === 'official'
    this.audit(actorId, 'school.tier.set', 'school', schoolId, tier)
    this.save()
    return ok({ ...school })
  }

  // ==================== ACADEMIC CALENDAR ====================================

  async listAcademicYears(schoolId: ID) {
    return ok(this.db.academicYears.filter((y) => y.schoolId === schoolId).sort((a, b) => a.startDate.localeCompare(b.startDate)))
  }

  async createAcademicYear(schoolId: ID, actorId: ID, input: { name: string; startDate: string; endDate: string }) {
    const year: AcademicYear = { id: uid('year'), schoolId, name: input.name, startDate: input.startDate, endDate: input.endDate, createdAt: nowIso() }
    this.db.academicYears.push(year)
    this.audit(actorId, 'academic_year.create', 'academic_year', year.id)
    this.save()
    return ok(year)
  }

  async listTerms(schoolId: ID, yearId?: ID) {
    return ok(this.db.terms.filter((t) => t.schoolId === schoolId && (yearId ? t.academicYearId === yearId : true)).sort((a, b) => a.startDate.localeCompare(b.startDate)))
  }

  async createTerm(schoolId: ID, actorId: ID, input: { academicYearId: ID; name: string; kind: 'term' | 'semester'; startDate: string; endDate: string }) {
    const term: TermOrSemester = { id: uid('term'), schoolId, academicYearId: input.academicYearId, name: input.name, kind: input.kind, startDate: input.startDate, endDate: input.endDate, createdAt: nowIso() }
    this.db.terms.push(term)
    this.audit(actorId, 'term.create', 'term', term.id)
    this.save()
    return ok(term)
  }

  async listGrades(userId: ID) {
    return ok(this.db.grades.filter((g) => g.userId === userId))
  }

  async addGrade(actorId: ID, input: Partial<GradeEntry>) {
    const grade: GradeEntry = {
      id: uid('g'), userId: input.userId ?? '', schoolId: input.schoolId ?? '', academicYearId: input.academicYearId ?? '',
      termOrSemesterId: input.termOrSemesterId, courseId: input.courseId, courseName: input.courseName ?? 'Course',
      creditHours: input.creditHours, score: input.score ?? 0, gradeLetter: input.gradeLetter,
      gradePoint: input.gradePoint, kind: input.kind ?? 'jhs_shs', createdAt: nowIso(),
    }
    this.db.grades.push(grade)
    this.audit(actorId, 'grade.add', 'grade', grade.id)
    this.save()
    return ok(grade)
  }

  async listGpaSummaries(userId: ID) {
    return ok(this.db.gpaSummaries.filter((g) => g.userId === userId))
  }

  async computeTranscript(userId: ID): Promise<ApiResult<TranscriptData>> {
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    const myGrades = this.db.grades.filter((g) => g.userId === userId)
    const mySchoolId = user.schoolId ?? myGrades[0]?.schoolId
    const years = this.db.academicYears.filter((y) => y.schoolId === mySchoolId)
    const termsByYear = (yearId: ID) => this.db.terms.filter((t) => t.academicYearId === yearId)

    const result: TranscriptData = { userId, educationLevel: user.educationLevel, years: [], computedAt: nowIso() }

    for (const year of years) {
      const terms = termsByYear(year.id)
      const yearTerm: TranscriptData['years'][number] = { year, terms: [] }
      for (const term of terms) {
        const termGrades = myGrades.filter((g) => g.termOrSemesterId === term.id)
        if (!termGrades.length) continue
        if (user.educationLevel === 'UNIVERSITY') {
          const { gpa } = universityGpa(termGrades)
          yearTerm.terms.push({ term, grades: termGrades, gpa })
        } else {
          yearTerm.terms.push({ term, grades: termGrades, aggregate: jhsShsAggregate(termGrades) })
        }
      }
      if (user.educationLevel === 'UNIVERSITY') {
        const yearGrades = myGrades.filter((g) => g.academicYearId === year.id)
        if (yearGrades.length) yearTerm.gpa = universityGpa(yearGrades).gpa
      } else {
        const yearGrades = myGrades.filter((g) => g.academicYearId === year.id)
        if (yearGrades.length) yearTerm.aggregate = jhsShsAggregate(yearGrades)
      }
      result.years.push(yearTerm)
    }

    if (user.educationLevel === 'UNIVERSITY') {
      result.cumulativeGpa = universityGpa(myGrades).gpa
    } else {
      result.cumulativeAggregate = jhsShsAggregate(myGrades)
    }
    return ok(result)
  }

  // ============================ CLUBS =========================================

  async listClubs(filters?: { schoolId?: ID }) {
    let list = this.db.clubs
    if (filters?.schoolId) list = list.filter((c) => c.schoolId === filters.schoolId)
    return ok(list)
  }

  async getClub(id: ID) {
    const c = this.db.clubs.find((x) => x.id === id)
    return c ? ok({ ...c }) : err('Club not found')
  }

  async createClub(userId: ID, input: Partial<Club>) {
    const club: Club = { id: uid('club'), name: input.name ?? 'New club', description: input.description ?? '', creatorId: userId, schoolId: input.schoolId, affiliationStatus: input.affiliationStatus ?? 'pending_school_approval', createdAt: nowIso() }
    this.db.clubs.push(club)
    this.db.clubMemberships.push({ id: uid('cm'), clubId: club.id, userId, role: 'admin', joinedAt: nowIso() })
    this.save()
    return ok(club)
  }

  async deleteClub(userId: ID, clubId: ID) {
    this.db.clubs = this.db.clubs.filter((c) => !(c.id === clubId && c.creatorId === userId))
    this.save()
    return ok({ ok: true })
  }

  async joinClub(userId: ID, clubId: ID) {
    const existing = this.db.clubMemberships.find((m) => m.clubId === clubId && m.userId === userId)
    if (existing) return err('Already a member')
    const m: ClubMembership = { id: uid('cm'), clubId, userId, role: 'member', joinedAt: nowIso() }
    this.db.clubMemberships.push(m)
    this.save()
    const club = this.db.clubs.find((c) => c.id === clubId)
    if (club) this.notify(club.creatorId, 'club_join', 'Someone joined your club', `${this.getUser(userId)?.displayName ?? 'A skuuldent'} joined ${club.name}.`)
    return ok(m)
  }

  async listClubMembers(clubId: ID) {
    return ok(this.db.clubMemberships.filter((m) => m.clubId === clubId))
  }

  async listClubPosts(clubId: ID) {
    return ok(this.db.clubPosts.filter((p) => p.clubId === clubId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async postToClub(userId: ID, clubId: ID, body: string) {
    const p: ClubPost = { id: uid('cp'), clubId, userId, body, createdAt: nowIso() }
    this.db.clubPosts.push(p)
    this.save()
    return ok(p)
  }

  // ============================ COURSES ======================================

  async listCourses(filters?: { level?: EducationLevel; subject?: string; onlyOfficial?: boolean }) {
    let out = this.db.courses.filter((c) =>
      (filters?.level ? c.educationLevel === filters.level : true) &&
      (filters?.subject ? c.subject === filters.subject : true) &&
      (filters?.onlyOfficial ? c.isOfficial === true : true),
    )
    out = out.map((c) => ({ ...c, lessons: this.db.lessons.filter((l) => l.courseId === c.id).sort((a, b) => a.order - b.order) }))
    return ok(out)
  }

  async getCourse(id: ID) {
    const course = this.db.courses.find((c) => c.id === id)
    if (!course) return err('Course not found')
    return ok({ ...course, lessons: this.db.lessons.filter((l) => l.courseId === id).sort((a, b) => a.order - b.order) })
  }

  async createCourse(creatorId: ID, input: Partial<Course>) {
    const course: Course = {
      id: uid('course'), title: input.title ?? 'Untitled course', educationLevel: input.educationLevel ?? 'OTHER',
      subject: input.subject ?? 'General', topic: input.topic ?? 'General', description: input.description ?? '',
      creditHours: input.creditHours, isOfficial: input.isOfficial ?? false, teacherId: input.teacherId ?? creatorId,
      classroomId: input.classroomId, lessons: [], coverUrl: input.coverUrl, priceCedis: input.priceCedis ?? 0, createdAt: nowIso(),
    }
    this.db.courses.push(course)
    this.save()
    return ok(course)
  }

  async addLessonToCourse(courseId: ID, actorId: ID, input: Partial<Lesson>) {
    const course = this.db.courses.find((c) => c.id === courseId)
    if (!course) return err('Course not found')
    const order = this.db.lessons.filter((l) => l.courseId === courseId).length + 1
    const lesson: Lesson = { id: uid('les'), courseId, title: input.title ?? 'Lesson', contentType: input.contentType ?? 'text', contentMarkdown: input.contentMarkdown, videoUrl: input.videoUrl, videoLowUrl: input.videoLowUrl, durationSec: input.durationSec, order, transcriptId: input.transcriptId, createdAt: nowIso() }
    this.db.lessons.push(lesson)
    if (input.transcriptId === undefined && input.videoUrl) {
      const t = await this.requestTranscript({ videoId: lesson.id, videoKind: 'lesson' })
      if (t.ok && t.data) {
        lesson.transcriptId = t.data.id
        this.db.transcripts.push(t.data)
      }
    }
    this.save()
    return ok(lesson)
  }

  async getCourseProgress(userId: ID, courseId: ID) {
    const p = this.db.progress.find((x) => x.userId === userId && x.courseId === courseId)
    return p ? ok({ ...p }) : err('No progress yet')
  }

  async updateLessonProgress(userId: ID, courseId: ID, lessonId: ID, completed: boolean) {
    let p = this.db.progress.find((x) => x.userId === userId && x.courseId === courseId)
    if (!p) {
      p = { id: uid('p'), courseId, userId, lessonProgress: {}, streakDays: 0, lastVisitedAt: nowIso(), percentComplete: 0 }
      this.db.progress.push(p)
    }
    p.lessonProgress[lessonId] = { completed, lastVisitedAt: nowIso() }
    p.lastVisitedAt = nowIso()
    const course = this.db.courses.find((c) => c.id === courseId)
    const lessonCount = course ? this.db.lessons.filter((l) => l.courseId === courseId).length : 1
    const done = Object.values(p.lessonProgress).filter((x) => x.completed).length
    p.percentComplete = lessonCount ? Math.round((done / lessonCount) * 100) : 0
    if (completed) {
      const dayKey = new Date().toDateString()
      if (p.streakDays === 0) p.streakDays = 1
      else if (p._lastStreakDay !== dayKey) {
        const yesterday = new Date(Date.now() - 86400000).toDateString()
        p.streakDays = p._lastStreakDay === yesterday ? p.streakDays + 1 : 1
      }
      p._lastStreakDay = dayKey
    }
    this.save()
    return ok({ ...p })
  }

  // ============================ CLASSROOMS ===================================

  async listClassrooms(filters?: { level?: EducationLevel; subject?: string }) {
    return ok(this.db.classrooms.filter((c) => (filters?.level ? c.educationLevel === filters.level : true) && (filters?.subject ? c.subject === filters.subject : true)).map((c) => ({ ...c })))
  }

  async getClassroom(id: ID) {
    const c = this.db.classrooms.find((x) => x.id === id)
    return c ? ok({ ...c }) : err('Classroom not found')
  }

  async createClassroom(teacherId: ID, input: Partial<Classroom>) {
    const c: Classroom = { id: uid('class'), teacherId, title: input.title ?? 'New classroom', subject: input.subject ?? 'General', educationLevel: input.educationLevel ?? 'OTHER', description: input.description ?? '', isPaid: input.isPaid ?? false, priceCedis: input.priceCedis ?? 0, isPublic: input.isPublic ?? true, createdAt: nowIso() }
    this.db.classrooms.push(c)
    this.save()
    return ok(c)
  }

  async enroll(userId: ID, classroomId: ID, paymentMethod?: string) {
    const c = this.db.classrooms.find((x) => x.id === classroomId)
    if (!c) return err('Classroom not found')
    const existing = this.db.enrollments.find((e) => e.classroomId === classroomId && e.userId === userId)
    if (existing) return err('Already enrolled')
    const enrollment: Enrollment = { id: uid('e'), classroomId, userId, status: 'active', createdAt: nowIso() }
    if (c.isPaid && c.priceCedis > 0) {
      if (!paymentMethod) return err('This classroom costs GH₵' + c.priceCedis + ' — choose a payment method')
      const payments = getPaymentsProvider()
      const user = this.getUser(userId)
      const init = await payments.initPayment({ method: paymentMethod as never, amountCedis: c.priceCedis, currency: 'GHS', email: user?.email ?? '', momoNumber: user?.phone, metadata: { description: `Enrollment: ${c.title}` } })
      if (!init.ok) return err(init.error ?? 'Payment failed')
      this.addLedger(userId, 'classroom_enrollment', -c.priceCedis, `Enrollment: ${c.title}`)
      const teacher = this.getUser(c.teacherId)
      if (teacher) {
        teacher.payoutBalance += c.priceCedis * 0.85
        this.addLedger(c.teacherId, 'purchase', c.priceCedis * 0.85, `Enrollment revenue: ${c.title}`, enrollment.id)
      }
    }
    this.db.enrollments.push(enrollment)
    this.save()
    this.notify(c.teacherId, 'classroom_enrollment', 'A skuuldent joined your classroom', `${this.getUser(userId)?.displayName ?? 'Someone'} enrolled in ${c.title}.`)
    return ok(enrollment)
  }

  async listEnrollments(classroomId: ID) {
    return ok(this.db.enrollments.filter((e) => e.classroomId === classroomId))
  }

  async listMyEnrollments(userId: ID) {
    return ok(this.db.enrollments.filter((e) => e.userId === userId && e.status === 'active'))
  }

  async addLessonToClassroom(classroomId: ID, actorId: ID, input: Partial<Lesson>) {
    const order = this.db.lessons.filter((l) => l.classroomId === classroomId).length + 1
    const lesson: Lesson = { id: uid('les'), classroomId, title: input.title ?? 'Lesson', contentType: input.contentType ?? 'text', contentMarkdown: input.contentMarkdown, videoUrl: input.videoUrl, videoLowUrl: input.videoLowUrl, durationSec: input.durationSec, order, transcriptId: input.transcriptId, createdAt: nowIso() }
    this.db.lessons.push(lesson)
    this.save()
    return ok(lesson)
  }

  async listClassroomLessons(classroomId: ID) {
    return ok(this.db.lessons.filter((l) => l.classroomId === classroomId).sort((a, b) => a.order - b.order))
  }

  // ===================== LIVE STREAMING & WHITEBOARD =========================

  async createLiveSession(teacherId: ID, classroomId: ID, input: { title: string; isPublic: boolean }) {
    const stream = getStreamProvider()
    const sessionId = uid('live')
    await stream.createRoom(sessionId, input.title)
    const session: LiveSessionView = { id: sessionId, classroomId, teacherId, title: input.title, isPublic: input.isPublic, status: 'live', startedAt: nowIso(), viewerCount: 0, whiteboardSnapshots: [] }
    this.db.liveSessions.push(session)
    this.save()
    return ok({ ...session })
  }

  async getLiveSession(id: ID) {
    const s = this.db.liveSessions.find((x) => x.id === id)
    return s ? ok({ ...s, whiteboardSnapshots: this.db.whiteboardSnapshots.filter((w) => w.sessionId === id).map((w) => w.dataUrl) }) : err('Session not found')
  }

  async listLiveSessions(classroomId?: ID) {
    return ok(this.db.liveSessions.filter((s) => (classroomId ? s.classroomId === classroomId : true)).map((s) => ({ ...s, whiteboardSnapshots: this.db.whiteboardSnapshots.filter((w) => w.sessionId === s.id).map((w) => w.dataUrl) })))
  }

  async endLiveSession(id: ID, options: { recordAsLesson: boolean; clipToReel: boolean }) {
    const s = this.db.liveSessions.find((x) => x.id === id)
    if (!s) return err('Session not found')
    s.status = 'ended'
    s.endedAt = nowIso()
    const stream = getStreamProvider()
    const rec = await stream.getRecording(id)
    if (rec.ok && rec.url) s.videoUrl = rec.url
    if (options.recordAsLesson && s.videoUrl) {
      const lesson: Lesson = { id: uid('les'), classroomId: s.classroomId, title: s.title + ' (recorded)', contentType: 'video', videoUrl: s.videoUrl, order: this.db.lessons.filter((l) => l.classroomId === s.classroomId).length + 1, durationSec: 900, createdAt: nowIso() }
      this.db.lessons.push(lesson)
      s.recordingLessonId = lesson.id
    }
    if (options.clipToReel) {
      const teacher = this.getUser(s.teacherId)
      const cls = this.db.classrooms.find((c) => c.id === s.classroomId)
      const reel: Reel = { id: uid('reel'), userId: s.teacherId, title: s.title + ' — clip', description: 'Recorded from a live session', subject: cls?.subject ?? 'General', educationLevel: cls?.educationLevel ?? 'OTHER', videoUrl: s.videoUrl ?? SAMPLE_VIDEOS.bbb, durationSec: 60, sourceKind: 'live_clip', moderationStatus: 'approved', reported: false, createdAt: nowIso() }
      this.db.reels.push(reel)
      void teacher
    }
    this.save()
    return ok({ ...s, whiteboardSnapshots: this.db.whiteboardSnapshots.filter((w) => w.sessionId === id).map((w) => w.dataUrl) })
  }

  async saveWhiteboardSnapshot(sessionId: ID, dataUrl: string, actorId: ID) {
    this.db.whiteboardSnapshots.push({ sessionId, dataUrl })
    this.save()
    return ok({ ok: true })
  }

  async listWhiteboardSnapshots(sessionId: ID) {
    return ok(this.db.whiteboardSnapshots.filter((w) => w.sessionId === sessionId).map((w) => w.dataUrl))
  }

  // ==================== REELS & ENGAGEMENT ===================================

  async listReels(_options?: FeedOptions & { includeAll?: boolean }) {
    const filtered = _options?.includeAll ? this.db.reels : this.db.reels.filter((r) => r.moderationStatus === 'approved')
    return ok(filtered.sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async getReel(id: ID) {
    const r = this.db.reels.find((x) => x.id === id)
    return r ? ok({ ...r }) : err('Reel not found')
  }

  async uploadReel(userId: ID, input: Partial<Reel>) {
    const reel: Reel = { id: uid('reel'), userId, title: input.title ?? 'New reel', description: input.description ?? '', subject: input.subject ?? 'General', educationLevel: input.educationLevel ?? 'OTHER', videoUrl: input.videoUrl ?? '', videoLowUrl: input.videoLowUrl, thumbUrl: input.thumbUrl, durationSec: input.durationSec ?? 30, sourceKind: input.sourceKind ?? 'upload', sourceLessonId: input.sourceLessonId, moderationStatus: 'approved', reported: false, createdAt: nowIso() }
    this.db.reels.push(reel)
    if (reel.videoUrl) {
      const t = await this.requestTranscript({ videoId: reel.id, videoKind: 'reel' })
      if (t.ok && t.data) {
        reel.transcriptId = t.data.id
        this.db.transcripts.push(t.data)
      }
    }
    this.save()
    return ok(reel)
  }

  async getFeed(userId: ID, options?: FeedOptions) {
    const viewer = this.getUser(userId)
    if (!viewer) return err('Account not found')
    const reels = this.db.reels.filter((r) => r.moderationStatus === 'approved')
    const creators = new Map(this.db.users.map((u) => [u.id, { id: u.id, displayName: u.displayName, avatarUrl: u.avatarUrl }]))
    const follows = this.db.follows.filter((f) => f.followerId === userId)
    const ranked = rankFeed(
      { viewer: { id: userId, educationLevel: viewer.educationLevel, program: viewer.program, schoolId: viewer.schoolId }, reels, creators, engagementEvents: this.db.engagementEvents, follows },
      DEFAULT_WEIGHTS,
      options?.limit ?? 20,
    )
    return ok(ranked)
  }

  async likeReel(userId: ID, reelId: ID) {
    await this.logEngagement({ userId, targetType: 'reel', targetId: reelId, eventType: 'like', weight: 1 })
    return ok({ ok: true })
  }

  async commentOnReel(userId: ID, reelId: ID, body: string) {
    const c: ReelComment = { id: uid('c'), reelId, userId, body, createdAt: nowIso(), reported: false }
    this.db.reelComments.push(c)
    await this.logEngagement({ userId, targetType: 'reel', targetId: reelId, eventType: 'comment', weight: 1 })
    const reel = this.db.reels.find((r) => r.id === reelId)
    if (reel) this.notify(reel.userId, 'classroom_enrollment', 'New comment on your reel', body.slice(0, 60))
    this.save()
    return ok(c)
  }

  async listReelComments(reelId: ID) {
    return ok(this.db.reelComments.filter((c) => c.reelId === reelId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)))
  }

  async logEngagement(event: Omit<EngagementEvent, 'id' | 'createdAt'>) {
    // Auto-completion/rewatch dedupe would live here in a real backend;
    // for the local provider we log every event and cap watch weights.
    this.db.engagementEvents.push({ id: uid('ev'), createdAt: nowIso(), ...event })
    this.save()
    return ok({ ok: true })
  }

  async listMyReels(userId: ID) {
    return ok(this.db.reels.filter((r) => r.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async deleteReel(userId: ID, reelId: ID) {
    this.db.reels = this.db.reels.filter((r) => !(r.id === reelId && r.userId === userId))
    this.save()
    return ok({ ok: true })
  }

  async deleteReelComment(userId: ID, commentId: ID) {
    this.db.reelComments = this.db.reelComments.filter((c) => !(c.id === commentId && c.userId === userId))
    this.save()
    return ok({ ok: true })
  }

  async reportContent(reporterId: ID, targetType: string, targetId: ID, reason: string) {
    const report: ReportItem = { id: uid('report'), reporterId, targetType: targetType as ReportItem['targetType'], targetId, reason, status: 'open', createdAt: nowIso() }
    this.db.reports.push(report)
    if (targetType === 'reel') {
      const reel = this.db.reels.find((r) => r.id === targetId)
      if (reel) reel.reported = true
    }
    this.save()
    return ok(report)
  }

  // ============================ FOLLOWS ======================================

  async follow(followerId: ID, followingId: ID, kind: 'creator' | 'long_form' | 'school') {
    if (followerId === followingId) return err('You cannot follow yourself')
    if (this.db.follows.some((f) => f.followerId === followerId && f.followingId === followingId && f.followingKind === kind)) return err('Already following')
    const f: Follow = { id: uid('f'), followerId, followingId, followingKind: kind, createdAt: nowIso() }
    this.db.follows.push(f)
    await this.logEngagement({ userId: followerId, targetType: 'reel', targetId: followingId, eventType: 'follow', weight: 1 })
    this.notify(followingId, 'new_follower', 'You have a new follower', this.getUser(followerId)?.displayName ?? 'A skuuldent')
    this.save()
    return ok(f)
  }

  async unfollow(followerId: ID, followingId: ID) {
    this.db.follows = this.db.follows.filter((f) => !(f.followerId === followerId && f.followingId === followingId))
    this.save()
    return ok({ ok: true })
  }

  async isFollowing(followerId: ID, followingId: ID) {
    return ok(this.db.follows.some((f) => f.followerId === followerId && f.followingId === followingId))
  }

  async listFollowing(userId: ID) {
    return ok(this.db.follows.filter((f) => f.followerId === userId))
  }

  // ============================ HOMEWORK Q&A =================================

  async listQuestions(filters?: { subject?: string; status?: string }) {
    return ok(this.db.qaQuestions.filter((q) => (filters?.subject ? q.subject === filters.subject : true) && (filters?.status ? q.status === filters.status : true)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async getQuestion(id: ID) {
    const q = this.db.qaQuestions.find((x) => x.id === id)
    return q ? ok({ ...q }) : err('Question not found')
  }

  async askQuestion(userId: ID, input: Partial<QaQuestion>) {
    const q: QaQuestion = { id: uid('qa'), userId, title: input.title ?? 'Question', bodyMarkdown: input.bodyMarkdown ?? '', subject: input.subject ?? 'General', educationLevel: input.educationLevel ?? 'OTHER', imageUrl: input.imageUrl, status: 'open', createdAt: nowIso(), reported: false }
    this.db.qaQuestions.push(q)
    this.save()
    return ok(q)
  }

  async listAnswers(questionId: ID) {
    return ok(this.db.qaAnswers.filter((a) => a.questionId === questionId).sort((a, b) => Number(b.verified) - Number(a.verified) || a.createdAt.localeCompare(b.createdAt)))
  }

  async answerQuestion(userId: ID, questionId: ID, bodyMarkdown: string) {
    const user = this.getUser(userId)
    const answer: QaAnswer = { id: uid('qa_a'), questionId, userId, bodyMarkdown, isTeacherAnswer: (user?.teacherVerificationTier ?? 'none') !== 'none', verified: false, upvotes: [], createdAt: nowIso() }
    this.db.qaAnswers.push(answer)
    const q = this.db.qaQuestions.find((x) => x.id === questionId)
    if (q) {
      q.status = 'answered'
      this.notify(q.userId, 'new_answer', 'Your question got an answer', bodyMarkdown.slice(0, 60))
    }
    this.save()
    return ok(answer)
  }

  async upvoteAnswer(userId: ID, answerId: ID) {
    const a = this.db.qaAnswers.find((x) => x.id === answerId)
    if (!a) return err('Answer not found')
    if (!a.upvotes.includes(userId)) a.upvotes.push(userId)
    this.save()
    return ok({ ...a })
  }

  async listMyQuestions(userId: ID) {
    return ok(this.db.qaQuestions.filter((q) => q.userId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async deleteQuestion(userId: ID, questionId: ID) {
    this.db.qaQuestions = this.db.qaQuestions.filter((q) => !(q.id === questionId && q.userId === userId))
    this.save()
    return ok({ ok: true })
  }

  // ============================ LONG-FORM POSTS ==============================

  async listPosts(filters?: { authorId?: ID; includeDrafts?: boolean }) {
    return ok(this.db.posts.filter((p) => (filters?.authorId ? p.userId === filters.authorId : true) && (filters?.includeDrafts ? true : p.status === 'published')).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async getPost(id: ID) {
    const p = this.db.posts.find((x) => x.id === id)
    return p ? ok({ ...p }) : err('Post not found')
  }

  async createPost(userId: ID, input: Partial<LongFormPost>) {
    const p: LongFormPost = { id: uid('post'), userId, title: input.title ?? 'Untitled', bodyMarkdown: input.bodyMarkdown ?? '', coverImageUrl: input.coverImageUrl, visibility: input.visibility ?? 'public', tags: input.tags ?? [], status: input.status ?? 'published', createdAt: nowIso(), updatedAt: nowIso(), reported: false }
    this.db.posts.push(p)
    this.save()
    const subs = this.db.postSubscriptions.filter((s) => s.authorId === userId)
    for (const s of subs) this.notify(s.subscriberId, 'new_post', 'New post', p.title)
    return ok(p)
  }

  async updatePost(postId: ID, patch: Partial<LongFormPost>) {
    const p = this.db.posts.find((x) => x.id === postId)
    if (!p) return err('Post not found')
    Object.assign(p, patch, { updatedAt: nowIso() })
    this.save()
    return ok({ ...p })
  }

  async deletePost(userId: ID, postId: ID) {
    this.db.posts = this.db.posts.filter((p) => !(p.id === postId && p.userId === userId))
    this.save()
    return ok({ ok: true })
  }

  async subscribeToAuthor(subscriberId: ID, authorId: ID) {
    if (this.db.postSubscriptions.some((s) => s.subscriberId === subscriberId && s.authorId === authorId)) return err('Already subscribed')
    const s: PostSubscription = { id: uid('ps'), subscriberId, authorId, createdAt: nowIso() }
    this.db.postSubscriptions.push(s)
    this.save()
    return ok(s)
  }

  async unsubscribeFromAuthor(subscriberId: ID, authorId: ID) {
    this.db.postSubscriptions = this.db.postSubscriptions.filter((s) => !(s.subscriberId === subscriberId && s.authorId === authorId))
    this.save()
    return ok({ ok: true })
  }

  async listSubscribers(authorId: ID) {
    return ok(this.db.postSubscriptions.filter((s) => s.authorId === authorId))
  }

  async isSubscribed(subscriberId: ID, authorId: ID) {
    return ok(this.db.postSubscriptions.some((s) => s.subscriberId === subscriberId && s.authorId === authorId))
  }

  // ============================ RESEARCH =====================================

  async listProjects(userId: ID) {
    return ok(this.db.projects.filter((p) => p.userId === userId || p.memberIds.includes(userId)))
  }

  async getProject(id: ID) {
    const p = this.db.projects.find((x) => x.id === id)
    return p ? ok({ ...p }) : err('Project not found')
  }

  async createProject(userId: ID, input: Partial<ResearchProject>) {
    const p: ResearchProject = { id: uid('proj'), userId, title: input.title ?? 'Untitled project', level: input.level ?? 'SHS', kind: input.kind ?? 'project_work', status: input.status ?? 'draft', memberIds: [userId], createdAt: nowIso(), updatedAt: nowIso() }
    this.db.projects.push(p)
    this.save()
    return ok(p)
  }

  async deleteProject(userId: ID, projectId: ID) {
    this.db.projects = this.db.projects.filter((p) => !(p.id === projectId && p.userId === userId))
    this.save()
    return ok({ ok: true })
  }

  async updateProject(id: ID, patch: Partial<ResearchProject>) {
    const p = this.db.projects.find((x) => x.id === id)
    if (!p) return err('Project not found')
    Object.assign(p, patch, { updatedAt: nowIso() })
    this.save()
    return ok({ ...p })
  }

  async addSource(projectId: ID, input: Partial<ResearchSource>) {
    const s: ResearchSource = { id: uid('src'), projectId, title: input.title ?? 'Source', authors: input.authors, url: input.url, citationStyle: input.citationStyle ?? 'APA', notes: input.notes ?? '', createdAt: nowIso() }
    this.db.sources.push(s)
    this.save()
    return ok(s)
  }

  async removeSource(projectId: ID, sourceId: ID) {
    this.db.sources = this.db.sources.filter((s) => !(s.id === sourceId && s.projectId === projectId))
    this.save()
    return ok({ ok: true })
  }

  async listSources(projectId: ID) {
    return ok(this.db.sources.filter((s) => s.projectId === projectId))
  }

  async addOutlineItem(projectId: ID, input: Partial<ResearchOutlineItem>) {
    const order = this.db.outlineItems.filter((o) => o.projectId === projectId).length + 1
    const item: ResearchOutlineItem = { id: uid('ol'), projectId, title: input.title ?? 'Section', order: input.order ?? order, notes: input.notes ?? '' }
    this.db.outlineItems.push(item)
    this.save()
    return ok(item)
  }

  async listOutline(projectId: ID) {
    return ok(this.db.outlineItems.filter((o) => o.projectId === projectId).sort((a, b) => a.order - b.order))
  }

  async listArchive(filters?: { level?: EducationLevel; kind?: string }) {
    return ok(this.db.archive.filter((a) => a.moderationStatus === 'published' && (filters?.level ? a.level === filters.level : true) && (filters?.kind ? a.kind === filters.kind : true)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async getArchiveEntry(id: ID) {
    const a = this.db.archive.find((x) => x.id === id)
    return a ? ok({ ...a }) : err('Entry not found')
  }

  async submitToArchive(userId: ID, input: Partial<ProjectArchiveEntry>) {
    const entry: ProjectArchiveEntry = { id: uid('arch'), title: input.title ?? 'Untitled', level: input.level ?? 'SHS', kind: input.kind ?? 'project_work', subject: input.subject, schoolName: input.schoolName, year: input.year ?? new Date().getFullYear().toString(), authorName: input.authorName ?? '', abstractMarkdown: input.abstractMarkdown ?? '', fileUrl: input.fileUrl, moderationStatus: 'pending', createdAt: nowIso() }
    this.db.archive.push(entry)
    this.save()
    this.audit(userId, 'archive.submit', 'project_archive_entry', entry.id)
    return ok(entry)
  }

  // ============================ TESTS ========================================

  async listTests(filters?: { examType?: string; subject?: string; level?: EducationLevel; includeClassroom?: boolean }) {
    return ok(this.db.tests.filter((t) =>
      (filters?.examType ? t.examType === filters.examType : true) &&
      (filters?.subject ? t.subject === filters.subject : true) &&
      (filters?.level ? t.educationLevel === filters.level : true) &&
      (filters?.includeClassroom ?? true ? true : t.examType === 'CLASSROOM'),
    ).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async getTest(id: ID) {
    const t = this.db.tests.find((x) => x.id === id)
    return t ? ok({ ...t }) : err('Test not found')
  }

  async createTest(creatorId: ID, input: Partial<Test>) {
    const t: Test = { id: uid('test'), title: input.title ?? 'New test', examType: input.examType ?? 'GENERAL', subject: input.subject ?? 'General', educationLevel: input.educationLevel ?? 'OTHER', kind: input.kind ?? 'objective', durationMinutes: input.durationMinutes ?? 30, questionCount: 0, creatorId, classroomId: input.classroomId, isPublic: input.isPublic ?? false, reviewStatus: 'pending_review', createdAt: nowIso() }
    this.db.tests.push(t)
    this.save()
    return ok(t)
  }

  async addQuestion(testId: ID, input: Partial<TestQuestion>) {
    const t = this.db.tests.find((x) => x.id === testId)
    if (!t) return err('Test not found')
    const order = this.db.testQuestions.filter((q) => q.testId === testId).length + 1
    const q: TestQuestion = { id: uid('tq'), testId, order, questionMarkdown: input.questionMarkdown ?? '', options: input.options, correctAnswer: input.correctAnswer, solutionMarkdown: input.solutionMarkdown, marks: input.marks ?? 1, kind: input.kind ?? 'objective' }
    this.db.testQuestions.push(q)
    t.questionCount = this.db.testQuestions.filter((x) => x.testId === testId).length
    this.save()
    return ok(q)
  }

  async listTestQuestions(testId: ID) {
    return ok(this.db.testQuestions.filter((q) => q.testId === testId).sort((a, b) => a.order - b.order))
  }

  async startAttempt(userId: ID, testId: ID) {
    const a: TestAttempt = { id: uid('att'), testId, userId, startedAt: nowIso(), answers: {}, score: 0, maxScore: 0, autoGraded: false, createdAt: nowIso() }
    this.db.attempts.push(a)
    this.save()
    return ok(a)
  }

  async submitAttempt(attemptId: ID, answers: Record<string, string>) {
    const attempt = this.db.attempts.find((a) => a.id === attemptId)
    if (!attempt) return err('Attempt not found')
    attempt.submittedAt = nowIso()
    attempt.durationSec = Math.round((new Date(attempt.submittedAt).getTime() - new Date(attempt.startedAt).getTime()) / 1000)
    attempt.answers = answers
    const questions = this.db.testQuestions.filter((q) => q.testId === attempt.testId)
    let score = 0
    let maxScore = 0
    let autoGraded = true
    for (const q of questions) {
      maxScore += q.marks
      if (q.kind === 'objective' && q.correctAnswer) {
        const chosen = answers[q.id]
        if (chosen && chosen.trim() === q.correctAnswer.trim()) score += q.marks
      } else {
        autoGraded = false
      }
    }
    attempt.score = score
    attempt.maxScore = maxScore
    attempt.autoGraded = autoGraded
    this.save()
    return ok({ ...attempt })
  }

  async listAttempts(userId: ID, testId?: ID) {
    return ok(this.db.attempts.filter((a) => a.userId === userId && (testId ? a.testId === testId : true)).sort((a, b) => b.submittedAt?.localeCompare(a.submittedAt ?? '') ?? 0))
  }

  async getAttempt(id: ID) {
    const a = this.db.attempts.find((x) => x.id === id)
    return a ? ok({ ...a }) : err('Attempt not found')
  }

  async verifyAnswer(verifierId: ID, targetType: 'qa_answer' | 'test_question', targetId: ID, verified: boolean, note?: string) {
    const v: AnswerVerification = { id: uid('av'), targetType, targetId, verifierId, verified, note, createdAt: nowIso() }
    this.db.answerVerifications.push(v)
    if (targetType === 'qa_answer') {
      const a = this.db.qaAnswers.find((x) => x.id === targetId)
      if (a) {
        a.verified = verified
        this.notify(a.userId, 'answer_verified', verified ? 'Your answer is now teacher-verified' : 'An answer you gave was flagged', note ?? '')
      }
    }
    this.audit(verifierId, 'answer.verify', targetType, targetId, verified ? 'verified' : 'revoked')
    this.save()
    return ok(v)
  }

  // ==================== COMPETITIONS & LEADERBOARDS ==========================

  async listCompetitions() {
    return ok([...this.db.competitions].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async getCompetition(id: ID) {
    const c = this.db.competitions.find((x) => x.id === id)
    return c ? ok({ ...c }) : err('Competition not found')
  }

  async createCompetition(creatorId: ID, input: Partial<Competition>) {
    const c: Competition = { id: uid('comp'), title: input.title ?? 'New competition', mode: input.mode ?? 'async', status: input.status ?? 'draft', level: input.level ?? 'SHS', startAt: input.startAt ?? nowIso(), endAt: input.endAt ?? nowIso(), roundDurationMinutes: input.roundDurationMinutes ?? 60, questionBankTestIds: input.questionBankTestIds ?? [], schools: input.schools ?? [], createdAt: nowIso(), creatorId }
    this.db.competitions.push(c)
    this.audit(creatorId, 'competition.create', 'competition', c.id)
    this.save()
    return ok(c)
  }

  async submitCompetitionEntry(userId: ID, competitionId: ID, schoolId: ID, answers: Record<string, string>) {
    const comp = this.db.competitions.find((c) => c.id === competitionId)
    if (!comp) return err('Competition not found')
    let score = 0
    for (const testId of comp.questionBankTestIds) {
      const questions = this.db.testQuestions.filter((q) => q.testId === testId)
      for (const q of questions) {
        if (q.correctAnswer && answers[q.id] && answers[q.id].trim() === q.correctAnswer.trim()) score += q.marks
      }
    }
    const entry: CompetitionEntry = { id: uid('ce'), competitionId, schoolId, score, answeredQuestions: Object.keys(answers), submittedAt: nowIso(), createdAt: nowIso() }
    this.db.competitionEntries.push(entry)
    const user = this.getUser(userId)
    if (user) {
      user.payoutBalance = 0 // placeholder, no direct reward
      const medal = score >= 60 ? ' 🏆' : ''
      this.notify(userId, 'competition', 'Competition submitted', `Your school scored ${score} points${medal}`)
    }
    this.save()
    return ok(entry)
  }

  async listLeaderboards(scope: 'school' | 'individual', metric = 'overall') {
    return ok(this.db.leaderboards.filter((l) => l.scope === scope && l.metric === metric).sort((a, b) => b.score - a.score))
  }

  // ============================ NEWS & EVENTS ================================

  async listNews() {
    return ok([...this.db.news].sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.createdAt.localeCompare(a.createdAt)))
  }

  async getNews(id: ID) {
    const n = this.db.news.find((x) => x.id === id)
    return n ? ok(n) : { ok: false, error: 'Not found' }
  }

  async createNews(creatorId: ID, input: Partial<NewsPost>) {
    const n: NewsPost = { id: uid('news'), title: input.title ?? 'News', bodyMarkdown: input.bodyMarkdown ?? '', category: input.category ?? 'general', isPinned: input.isPinned ?? false, createdAt: nowIso(), createdByUserId: creatorId }
    this.db.news.push(n)
    this.audit(creatorId, 'news.create', 'news', n.id)
    this.save()
    return ok(n)
  }

  async listEvents(filters?: { kind?: string; schoolId?: ID }) {
    return ok(this.db.events.filter((e) => (filters?.kind ? e.kind === filters.kind : true) && (filters?.schoolId ? e.schoolId === filters.schoolId : true)).sort((a, b) => a.startsAt.localeCompare(b.startsAt)))
  }

  async getEvent(id: ID) {
    const e = this.db.events.find((x) => x.id === id)
    return e ? ok(e) : { ok: false, error: 'Not found' }
  }

  async createEvent(creatorId: ID, input: Partial<EventItem>) {
    const e: EventItem = { id: uid('ev'), title: input.title ?? 'Event', description: input.description ?? '', startsAt: input.startsAt ?? nowIso(), endsAt: input.endsAt ?? nowIso(), kind: input.kind ?? 'general', schoolId: input.schoolId, reminderSent: false, createdAt: nowIso() }
    this.db.events.push(e)
    this.audit(creatorId, 'event.create', 'event', e.id)
    this.save()
    return ok(e)
  }

  // ============================ MARKETPLACE ==================================

  async listMarketplace(filters?: { kind?: 'textbook' | 'merch'; schoolId?: ID; includeAll?: boolean }) {
    return ok(this.db.marketplace.filter((m) => (filters?.includeAll || m.moderationStatus === 'approved') && (filters?.kind ? m.kind === filters.kind : true) && (filters?.schoolId ? m.schoolId === filters.schoolId : true)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async getItem(id: ID) {
    const item = this.db.marketplace.find((x) => x.id === id)
    return item ? ok({ ...item }) : err('Item not found')
  }

  async createItem(sellerId: ID, input: Partial<MarketplaceItem>) {
    const item: MarketplaceItem = { id: uid('item'), kind: input.kind ?? 'textbook', title: input.title ?? 'New item', description: input.description ?? '', priceCedis: input.priceCedis ?? 0, coverUrl: input.coverUrl, fileUrl: input.fileUrl, schoolId: input.schoolId, sellerId, sellerKind: input.sellerKind ?? 'teacher', moderationStatus: 'pending', createdAt: nowIso() }
    this.db.marketplace.push(item)
    this.save()
    return ok(item)
  }

  async purchase(userId: ID, itemId: ID, paymentMethod: string) {
    const item = this.db.marketplace.find((x) => x.id === itemId)
    if (!item) return err('Item not found')
    if (item.priceCedis === 0) {
      this.db.library.push({ id: uid('lib'), userId, itemId, purchasedAt: nowIso() })
      this.addLedger(userId, 'purchase', 0, `Free item: ${item.title}`, item.id)
      this.save()
      const order: Order = { id: uid('order'), buyerId: userId, items: [{ itemId, qty: 1, unitPriceCedis: 0 }], totalCedis: 0, currency: 'GHS', paymentMethod: paymentMethod as Order['paymentMethod'], status: 'paid', createdAt: nowIso() }
      this.db.orders.push(order)
      this.save()
      return ok(order)
    }
    const payments = getPaymentsProvider()
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    const init = await payments.initPayment({ method: paymentMethod as never, amountCedis: item.priceCedis, currency: 'GHS', email: user.email, momoNumber: user.phone, metadata: { description: `Skuul purchase: ${item.title}` } })
    if (!init.ok) return err(init.error ?? 'Payment failed')
    const order: Order = { id: uid('order'), buyerId: userId, items: [{ itemId, qty: 1, unitPriceCedis: item.priceCedis }], totalCedis: item.priceCedis, currency: 'GHS', paymentMethod: paymentMethod as Order['paymentMethod'], status: 'paid', providerRef: init.providerRef, createdAt: nowIso() }
    this.db.orders.push(order)
    this.addLedger(userId, 'purchase', -item.priceCedis, `Purchase: ${item.title}`, order.id)
    this.db.library.push({ id: uid('lib'), userId, itemId, purchasedAt: nowIso() })
    if (item.sellerKind === 'teacher' && item.sellerId) {
      const seller = this.getUser(item.sellerId)
      if (seller) {
        seller.payoutBalance += item.priceCedis * 0.85
        this.addLedger(item.sellerId, 'purchase', item.priceCedis * 0.85, `Sale revenue: ${item.title}`, order.id)
      }
    }
    this.save()
    return ok(order)
  }

  async listMyLibrary(userId: ID) {
    return ok(this.db.library.filter((l) => l.userId === userId))
  }

  async listOrders(userId: ID) {
    return ok(this.db.orders.filter((o) => o.buyerId === userId).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async getOrder(id: ID) {
    const o = this.db.orders.find((x) => x.id === id)
    return o ? ok({ ...o }) : err('Order not found')
  }

  // ==================== PAYMENTS & PAYOUTS ===================================

  async subscribe(userId: ID, period: 'monthly' | 'yearly', paymentMethod: string) {
    const price = period === 'yearly' ? 150 : 15
    const payments = getPaymentsProvider()
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    const res = await payments.createSubscription({ method: paymentMethod as never, amountCedis: price, period, email: user.email, momoNumber: user.phone })
    if (!res.ok) return err(res.error ?? 'Subscription failed')
    const sub: Subscription = { id: uid('sub'), userId, status: 'active', period, priceCedis: price, startedAt: nowIso(), nextBillingAt: period === 'monthly' ? new Date(Date.now() + 30 * 86400000).toISOString() : new Date(Date.now() + 365 * 86400000).toISOString(), providerRef: res.providerRef, createdAt: nowIso() }
    this.db.subscriptions.push(sub)
    user.subscribed = true
    this.addLedger(userId, 'subscription', -price, `Skuul ${period} subscription`)
    this.save()
    this.notify(userId, 'subscription', 'Welcome to Skuul Plus', 'Ad-free, offline downloads and extra classroom enrollments unlocked. Akwaaba!')
    return ok(sub)
  }

  async cancelSubscription(userId: ID) {
    const sub = this.db.subscriptions.find((s) => s.userId === userId && s.status === 'active')
    if (sub) {
      sub.status = 'cancelled'
      const payments = getPaymentsProvider()
      if (sub.providerRef) await payments.cancelSubscription(sub.providerRef)
    }
    const user = this.getUser(userId)
    if (user) user.subscribed = false
    this.save()
    return ok({ ok: true })
  }

  async listSubscriptions(userId: ID) {
    return ok(this.db.subscriptions.filter((s) => s.userId === userId))
  }

  async listLedger(userId?: ID) {
    return ok(this.db.ledger.filter((l) => (userId ? l.userId === userId : true)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async getBalance(userId: ID) {
    const user = this.getUser(userId)
    return ok(user?.payoutBalance ?? 0)
  }

  async requestPayout(userId: ID, amountCedis: number, momoNumber: string, momoProvider: string) {
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    if (amountCedis <= 0) return err('Amount must be positive')
    if (amountCedis > user.payoutBalanceLimitCedis) return err(`Amount exceeds your current payout limit of GH₵${user.payoutBalanceLimitCedis}. This lifts as your trust level grows.`)
    if (amountCedis > user.payoutBalance) return err('Insufficient balance')
    const pr: PayoutRequest = { id: uid('payout'), userId, amountCedis, momoNumber, momoProvider: momoProvider as PayoutRequest['momoProvider'], status: 'pending', createdAt: nowIso() }
    this.db.payouts.push(pr)
    user.payoutBalance -= amountCedis
    this.save()
    return ok(pr)
  }

  async listPayoutRequests(status?: string) {
    return ok(this.db.payouts.filter((p) => (status ? p.status === status : true)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async reviewPayoutRequest(requestId: ID, approve: boolean, reviewerId: ID, note?: string) {
    const pr = this.db.payouts.find((p) => p.id === requestId)
    if (!pr) return err('Request not found')
    pr.status = approve ? 'approved' : 'denied'
    pr.reviewedBy = reviewerId
    pr.reviewedAt = nowIso()
    pr.note = note
    if (approve) {
      this.addLedger(pr.userId, 'payout', -pr.amountCedis, `Payout to MoMo ${pr.momoNumber}`, pr.id)
      this.notify(pr.userId, 'payout', 'Payout approved', `GH₵${pr.amountCedis} will be sent to ${pr.momoNumber}.`)
    } else {
      const user = this.getUser(pr.userId)
      if (user) user.payoutBalance += pr.amountCedis // refund withheld amount
      this.notify(pr.userId, 'payout', 'Payout request denied', note ?? 'Please contact support.')
    }
    this.audit(reviewerId, 'payout.review', 'payout', pr.id, approve ? 'approved' : 'denied')
    this.save()
    return ok({ ...pr })
  }

  async computeCreatorScores(period: string, poolCedis: number, actorId: ID) {
    const teachers = this.db.users.filter((u) => u.role === 'teacher' || (u.teacherVerificationTier ?? 'none') !== 'none')
    const classroomOfLesson = new Map(this.db.lessons.map((l) => [l.id, l.classroomId ?? '']))
    const classroomsByCreator = new Map<string, string[]>()
    for (const c of this.db.classrooms) {
      if (teacherIs(c.teacherId, teachers)) {
        const existing = classroomsByCreator.get(c.teacherId) ?? []
        classroomsByCreator.set(c.teacherId, [...existing, c.id])
      }
    }
    const enrollmentsByCreator: Record<string, number> = {}
    for (const teacher of teachers) {
      const classroomIds = classroomsByCreator.get(teacher.id) ?? []
      let count = 0
      for (const e of this.db.enrollments) {
        if (classroomIds.includes(e.classroomId)) count++
      }
      enrollmentsByCreator[teacher.id] = count
    }
    const lessonsByCreator = new Map<string, string[]>()
    for (const c of this.db.classrooms) {
      if (teacherIs(c.teacherId, teachers)) {
        const ids = this.db.lessons.filter((l) => l.classroomId === c.id).map((l) => l.id)
        lessonsByCreator.set(c.teacherId, [...(lessonsByCreator.get(c.teacherId) ?? []), ...ids])
      }
    }
    const signals = computeCreatorSignals({
      creators: teachers.map((t) => t.id),
      events: this.db.engagementEvents,
      enrollmentsByCreator,
      lessonsByCreator: Object.fromEntries(lessonsByCreator),
      liveSessionsByCreator: Object.fromEntries(this.db.liveSessions.map((s) => [s.teacherId, [s.id]])),
      weights: this.db.creatorWeights,
    })
    const scores = new Map<string, number>()
    for (const [id, sig] of signals) scores.set(id, computeCreatorScore(sig, this.db.creatorWeights))
    const allocations = allocatePool(scores, poolCedis)

    const results: CreatorScore[] = []
    for (const [userId, score] of scores) {
      const allocated = allocations.get(userId) ?? 0
      const sig = signals.get(userId)!
      const record: CreatorScore = { id: uid('cs'), userId, period, views: sig.views, watchMinutes: sig.watchMinutes, likes: sig.likes, shares: sig.shares, enrollments: sig.enrollments, score, allocatedCedis: allocated, createdAt: nowIso() }
      this.db.creatorScores = this.db.creatorScores.filter((c) => !(c.userId === userId && c.period === period))
      this.db.creatorScores.push(record)
      if (allocated > 0) {
        const user = this.getUser(userId)
        if (user) {
          user.payoutBalance += allocated
          this.addLedger(userId, 'creator_fund_allocation', allocated, `Creator fund allocation (${period})`, record.id)
        }
      }
      results.push(record)
    }
    this.audit(actorId, 'creator.scores.compute', undefined, undefined, period)
    this.save()
    return ok(results)
  }

  async listCreatorScores(period?: string) {
    return ok(this.db.creatorScores.filter((c) => (period ? c.period === period : true)).sort((a, b) => b.score - a.score))
  }

  async setCreatorScoreWeights(weights: CreatorScoreWeights, actorId: ID) {
    this.db.creatorWeights = { ...weights }
    this.audit(actorId, 'creator.weights.set', undefined, undefined, JSON.stringify(weights))
    this.save()
    return ok({ ...this.db.creatorWeights })
  }

  async getCreatorScoreWeights() {
    return ok({ ...this.db.creatorWeights })
  }

  async updatePayoutLimit(userId: ID, limitCedis: number, actorId: ID) {
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    user.payoutBalanceLimitCedis = limitCedis
    this.audit(actorId, 'user.payout_limit.set', 'user', userId, String(limitCedis))
    this.save()
    return ok({ ...user })
  }

  async getPayoutPoolHealth(): Promise<ApiResult<PayoutPoolHealth>> {
    const subRevenue = this.db.subscriptions.filter((s) => s.status === 'active').reduce((a, s) => a + s.priceCedis, 0)
    const totalAllocated = this.db.creatorScores.reduce((a, s) => a + s.allocatedCedis, 0)
    const totalPaid = this.db.payouts.filter((p) => p.status === 'approved').reduce((a, p) => a + p.amountCedis, 0)
    const pending = this.db.payouts.filter((p) => p.status === 'pending').reduce((a, p) => a + p.amountCedis, 0)
    return ok({ subscriptionRevenueCedis: subRevenue, totalAllocatedCedis: totalAllocated, totalPaidCedis: totalPaid, pendingCedis: pending })
  }

  async getAnalytics(): Promise<ApiResult<AnalyticsSummary>> {
    const totalSkuuldents = this.db.users.filter((u) => u.role !== 'platform_admin').length
    const activeSkuuldents = this.db.users.filter((u) => u.role !== 'platform_admin' && new Date(u.updatedAt).getTime() > Date.now() - 30 * 86400000).length

    const byDay = new Map<string, number>()
    for (const u of this.db.users) {
      const key = u.createdAt.slice(0, 10)
      byDay.set(key, (byDay.get(key) ?? 0) + 1)
    }
    const signupsByDay = Array.from(byDay.entries()).map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date)).slice(-30)

    const revenueCedis = this.db.orders.filter((o) => o.status === 'paid').reduce((a, o) => a + o.totalCedis, 0) + this.db.subscriptions.filter((s) => s.status === 'active').reduce((a, s) => a + s.priceCedis, 0)
    const subscriptionRevenueCedis = this.db.subscriptions.filter((s) => s.status === 'active').reduce((a, s) => a + s.priceCedis, 0)
    const takeRateCedis = this.db.orders.filter((o) => o.status === 'paid').reduce((a, o) => a + o.totalCedis, 0) * 0.15

    const topSchools = [...this.db.leaderboards]
      .filter((l) => l.scope === 'school' && l.metric === 'overall')
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((l) => ({ schoolId: l.schoolId ?? '', schoolName: this.db.schools.find((s) => s.id === l.schoolId)?.name ?? 'Unknown', score: l.score }))

    const topCreators = [...this.db.leaderboards]
      .filter((l) => l.scope === 'individual' && l.metric === 'overall')
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((l) => ({ userId: l.userId ?? '', displayName: this.db.users.find((u) => u.id === l.userId)?.displayName ?? 'Unknown', score: l.score }))

    const payoutPool = (await this.getPayoutPoolHealth()).data!
    const contentModerationQueue = this.db.reports.filter((r) => r.status === 'open').length + this.db.reels.filter((r) => r.moderationStatus === 'pending').length + this.db.tests.filter((t) => t.reviewStatus === 'pending_review').length

    return ok({ totalSkuuldents, activeSkuuldents, signupsByDay, revenueCedis, subscriptionRevenueCedis, takeRateCedis, topSchools, topCreators, payoutPool, contentModerationQueue })
  }

  // ==================== VERIFIED ANSWERS (ADMIN) =============================

  async listAnswerVerifications() {
    return ok([...this.db.answerVerifications].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  // ============================ ADMIN ========================================

  async adminLogin(username: string, password: string): Promise<ApiResult<AdminSession>> {
    if (username !== this.db.adminCredentials.username) return err('Invalid credentials')
    const h = await hash(password)
    if (h !== this.db.adminCredentials.passwordHash) return err('Invalid credentials')
    const session: AdminSession = { username, adminUserId: 'user_auntie', loggedInAt: nowIso() }
    this.audit('user_auntie', 'admin.login', undefined, undefined, username)
    return ok(session)
  }

  async adminLogout() {}

  async listAllUsers() {
    return ok(this.db.users.map((u) => ({ ...u })))
  }

  async suspendUser(userId: ID, suspend: boolean, actorId: ID) {
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    this.db.suspended[userId] = suspend
    this.audit(actorId, 'user.suspend', 'user', userId, String(suspend))
    this.save()
    return ok({ ...user })
  }

  async setUserVerification(userId: ID, patch: Partial<User>, actorId: ID) {
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    Object.assign(user, patch)
    if (patch.teacherVerificationTier && patch.teacherVerificationTier !== 'none') user.role = 'teacher'
    if (patch.guardianConsentStatus === 'granted') {
      const gc = this.db.guardianConsents.find((g) => g.userId === userId && g.status === 'pending')
      if (gc) {
        gc.status = 'granted'
        gc.consentedAt = nowIso()
      }
      user.requiresGuardian = false
    }
    this.audit(actorId, 'user.verification.set', 'user', userId, JSON.stringify(patch))
    this.save()
    return ok({ ...user })
  }

  async listReports(status?: string) {
    return ok(this.db.reports.filter((r) => (status ? r.status === status : true)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async reviewReport(reportId: ID, action: 'resolve' | 'dismiss' | 'remove_content', actorId: ID) {
    const report = this.db.reports.find((r) => r.id === reportId)
    if (!report) return err('Report not found')
    if (action === 'resolve') report.status = 'resolved'
    else if (action === 'dismiss') report.status = 'dismissed'
    else {
      report.status = 'resolved'
      await this.moderateContent(report.targetType, report.targetId, true, actorId)
    }
    this.audit(actorId, 'report.review', 'report', report.id, action)
    this.save()
    return ok({ ...report })
  }

  async moderateContent(targetType: string, targetId: ID, remove: boolean, actorId: ID) {
    if (targetType === 'reel') {
      const reel = this.db.reels.find((r) => r.id === targetId)
      if (reel) reel.moderationStatus = remove ? 'removed' : 'approved'
    } else if (targetType === 'qa_question') {
      const q = this.db.qaQuestions.find((x) => x.id === targetId)
      if (q) q.status = remove ? 'closed' : q.status
    } else if (targetType === 'qa_answer') {
      const a = this.db.qaAnswers.find((x) => x.id === targetId)
      if (a) a.bodyMarkdown = remove ? '(removed by moderation)' : a.bodyMarkdown
    } else if (targetType === 'post') {
      const p = this.db.posts.find((x) => x.id === targetId)
      if (p) p.status = remove ? 'removed' : 'published'
    } else if (targetType === 'marketplace') {
      const m = this.db.marketplace.find((x) => x.id === targetId)
      if (m) m.moderationStatus = remove ? 'removed' : 'approved'
    }
    this.audit(actorId, 'content.moderate', targetType, targetId, remove ? 'removed' : 'restored')
    this.save()
    return ok({ ok: true })
  }

  async reviewTest(testId: ID, approve: boolean, actorId: ID) {
    const t = this.db.tests.find((x) => x.id === testId)
    if (!t) return err('Test not found')
    t.reviewStatus = approve ? 'approved' : 'rejected'
    if (approve) t.isPublic = true
    this.audit(actorId, 'test.review', 'test', t.id, approve ? 'approved' : 'rejected')
    this.save()
    return ok({ ...t })
  }

  async listAuditLog() {
    return ok([...this.db.auditLog].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  // ============================ TRANSCRIPTS ==================================

  async listTranscripts(videoId?: ID) {
    return ok(this.db.transcripts.filter((t) => (videoId ? t.videoId === videoId : true)))
  }

  async requestTranscript(req: TranscriptRequest): Promise<ApiResult<Transcript>> {
    const existing = this.db.transcripts.find((t) => t.videoId === req.videoId && t.videoKind === req.videoKind)
    if (existing && existing.status === 'ready') return ok(existing)
    const provider = getTranscriptProvider()
    const res = await provider.transcribe(req)
    if (!res.ok || !res.transcript) return err(res.error ?? 'Transcription failed')
    this.db.transcripts.push(res.transcript)
    this.save()
    return ok(res.transcript)
  }
}

function teacherIs(userId: string, teachers: User[]): boolean {
  return teachers.some((t) => t.id === userId)
}

export function createProvider(): DataProvider {
  const useSupabase = Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
  if (useSupabase) {
    return createSupabaseProvider()
  }
  return new LocalProvider()
}

export function providerKind(): 'local' | 'supabase' {
  if (import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY) return 'supabase'
  return 'local'
}
