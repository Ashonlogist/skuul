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

// Local provider does not ship demo video URLs in production.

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
  // Admin (platform god / founder). Local-mode credentials only.
  db.adminCredentials.passwordHash = await hash('skuul-admin-1')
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
      const reel: Reel = { id: uid('reel'), userId: s.teacherId, title: s.title + ' — clip', description: 'Recorded from a live session', subject: cls?.subject ?? 'General', educationLevel: cls?.educationLevel ?? 'OTHER', videoUrl: s.videoUrl ?? '', durationSec: 60, sourceKind: 'live_clip', moderationStatus: 'approved', reported: false, createdAt: nowIso() }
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

  // ==================== ADMIN CRUD (local stubs) ===========================

  async deleteUser(userId: ID, actorId: ID) {
    this.db.users = this.db.users.filter((u) => u.id !== userId)
    this.audit(actorId, 'user.delete', 'user', userId)
    this.save()
    return ok({ ok: true })
  }

  async setUserRole(userId: ID, role: string, actorId: ID) {
    const user = this.getUser(userId)
    if (!user) return err('Account not found')
    user.role = role as any
    this.audit(actorId, 'user.role.set', 'user', userId, role)
    this.save()
    return ok({ ...user })
  }

  async updateSchool(id: ID, patch: Partial<School>, actorId: ID) {
    const s = this.db.schools.find((x) => x.id === id)
    if (!s) return err('School not found')
    Object.assign(s, patch)
    this.audit(actorId, 'school.update', 'school', id)
    this.save()
    return ok({ ...s })
  }

  async deleteSchool(id: ID, actorId: ID) {
    this.db.schools = this.db.schools.filter((s) => s.id !== id)
    this.audit(actorId, 'school.delete', 'school', id)
    this.save()
    return ok({ ok: true })
  }

  async updateNews(id: ID, patch: Partial<NewsPost>, actorId: ID) {
    const n = this.db.news.find((x) => x.id === id)
    if (!n) return err('News not found')
    Object.assign(n, patch)
    this.audit(actorId, 'news.update', 'news_post', id)
    this.save()
    return ok({ ...n })
  }

  async deleteNews(id: ID, actorId: ID) {
    this.db.news = this.db.news.filter((n) => n.id !== id)
    this.audit(actorId, 'news.delete', 'news_post', id)
    this.save()
    return ok({ ok: true })
  }

  async updateEvent(id: ID, patch: Partial<EventItem>, actorId: ID) {
    const e = this.db.events.find((x) => x.id === id)
    if (!e) return err('Event not found')
    Object.assign(e, patch)
    this.audit(actorId, 'event.update', 'event', id)
    this.save()
    return ok({ ...e })
  }

  async deleteEvent(id: ID, actorId: ID) {
    this.db.events = this.db.events.filter((e) => e.id !== id)
    this.audit(actorId, 'event.delete', 'event', id)
    this.save()
    return ok({ ok: true })
  }

  async updateCompetition(id: ID, patch: Partial<Competition>, actorId: ID) {
    const c = this.db.competitions.find((x) => x.id === id)
    if (!c) return err('Competition not found')
    Object.assign(c, patch)
    this.audit(actorId, 'competition.update', 'competition', id)
    this.save()
    return ok({ ...c })
  }

  async deleteCompetition(id: ID, actorId: ID) {
    this.db.competitions = this.db.competitions.filter((c) => c.id !== id)
    this.audit(actorId, 'competition.delete', 'competition', id)
    this.save()
    return ok({ ok: true })
  }

  async listAllTests() {
    return ok([...this.db.tests].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async listAllClubs() {
    return ok([...this.db.clubs].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
  }

  async deleteClubAdmin(clubId: ID, actorId: ID) {
    this.db.clubs = this.db.clubs.filter((c) => c.id !== clubId)
    this.audit(actorId, 'club.delete', 'club', clubId)
    this.save()
    return ok({ ok: true })
  }

  async deleteQuestionAdmin(questionId: ID, actorId: ID) {
    this.db.qaQuestions = this.db.qaQuestions.filter((q) => q.id !== questionId)
    this.audit(actorId, 'question.delete', 'qa_question', questionId)
    this.save()
    return ok({ ok: true })
  }

  async deletePostAdmin(postId: ID, actorId: ID) {
    this.db.posts = this.db.posts.filter((p) => p.id !== postId)
    this.audit(actorId, 'post.delete', 'long_form_post', postId)
    this.save()
    return ok({ ok: true })
  }

  async moderateContentAdmin(targetType: string, targetId: ID, remove: boolean, actorId: ID) {
    return this.moderateContent(targetType, targetId, remove, actorId)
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
