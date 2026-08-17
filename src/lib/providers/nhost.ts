// ---------------------------------------------------------------------------
// NHOST DataProvider — the real backend.
//
// Activated by setting VITE_NHOST_SUBDOMAIN + VITE_NHOST_REGION (see
// .env.example). Backed by Nhost Auth (password + email verification) and the
// Postgres/GraphQL schema in nhost/migrations/0001_init.sql. Every mutation is
// protected by the RLS policies in that migration; sensitive buckets
// (ID documents, claim evidence) never get public URLs.
//
// The provider maps the DataProvider surface onto a small generic GraphQL CRUD
// layer (insert_<table>, update_<table>_by_pk, <table> queries) plus the
// serverless functions under nhost/functions/ for the pieces that must run
// server-side (creator scoring, payouts, transcripts, payments webhook).
// ---------------------------------------------------------------------------

// NOTE: must be the vanilla client from @nhost/nhost-js. The NhostClient
// re-exported by @nhost/react forces `start: false` (it expects <NhostProvider>
// to boot the auth state machine), so auth calls would fail with
// "Auth interpreter not set" when the client is used directly as here.
import { NhostClient } from '@nhost/nhost-js'
import type {
  User, School, Reel, Course, Classroom, Test, MarketplaceItem, NewsPost, EventItem,
  Competition, LeaderboardRow, LongFormPost, ResearchProject, ProjectArchiveEntry,
  LibraryItem, Order, LedgerEntry, PayoutRequest, ReportItem, AdminAuditLog,
  AppNotification, QaQuestion, QaAnswer, ReelComment, Follow, ID, CourseProgress,
  CreatorScore, Club, ClubPost,
} from '../types'
import type {
  DataProvider, ApiResult, Session, AdminSession, SignupBasicInput, EducationProfileInput,
  TeacherVerificationInput, FeedOptions, Transcript, TranscriptRequest, CreatorScoreWeights,
  PayoutPoolHealth, AnalyticsSummary, TranscriptData, LiveSessionView,
} from './types'
import { defaultCreatorScoreWeights } from './types'
import { rankFeed, DEFAULT_WEIGHTS } from '../ranking/recommender'
import { getPaymentsProvider } from '../payments'

const subdomain = import.meta.env.VITE_NHOST_SUBDOMAIN as string
const region = import.meta.env.VITE_NHOST_REGION as string

let client: NhostClient | undefined

function getClient(): NhostClient {
  if (!client) {
    client = new NhostClient({ subdomain, region })
  }
  return client
}

// ------------------------- Generic GraphQL layer ----------------------------

function errMsg(e: unknown): string {
  if (Array.isArray(e)) return e.map((x: any) => x?.message ?? 'GraphQL error').join('; ')
  return (e as { message?: string })?.message ?? 'Request failed'
}

// Nhost functions return { res: { data, status }, error }.
async function callFn<T = unknown>(path: string, body?: Record<string, unknown>): Promise<{ data?: T; error?: string }> {
  const res = await getClient().functions.call(path, body ?? {})
  if (res.error) return { error: errMsg(res.error) }
  return { data: (res.res?.data ?? {}) as T }
}

async function gql<T = unknown>(query: string, vars?: Record<string, unknown>): Promise<T> {
  const res = await getClient().graphql.request(query, vars)
  if (res.error) {
    throw new Error(errMsg(res.error))
  }
  return res.data as T
}

type TableName =
  | 'users' | 'schools' | 'school_claims' | 'school_join_applications' | 'clubs'
  | 'club_memberships' | 'club_posts' | 'classrooms' | 'enrollments' | 'lessons'
  | 'courses' | 'course_progress' | 'academic_years' | 'terms_or_semesters' | 'grades'
  | 'gpa_summaries' | 'qa_questions' | 'qa_answers' | 'reels' | 'reel_comments'
  | 'follows' | 'engagement_events' | 'long_form_posts' | 'post_subscriptions'
  | 'research_projects' | 'research_sources' | 'research_outline_items' | 'project_archive_entries'
  | 'tests' | 'test_questions' | 'test_attempts' | 'answer_verifications' | 'competitions'
  | 'competition_entries' | 'leaderboards' | 'news_posts' | 'events' | 'marketplace_items'
  | 'orders' | 'library_items' | 'subscriptions' | 'ledger_entries' | 'creator_scores'
  | 'payouts' | 'teacher_verifications' | 'guardian_consents' | 'documents' | 'admin_audit_log'
  | 'reports' | 'notifications' | 'transcripts' | 'live_sessions' | 'whiteboard_snapshots'

const FIELDS: Record<string, string> = {
  users: 'id email phone role createdAt updatedAt educationLevel schoolId schoolName program dob requires_guardian guardian_consent_status teacher_verification_tier payout_balance_limit_cedis payout_balance content_review_priority avatarUrl bio onboarded subscribed emailVerified locale isAnonymous defaultRole roles metadata phoneNumber phoneNumberVerified activeMfaType disabled lastSeen isProfileComplete',
  schools: 'id name short_name levels city region verification_tier official_badge admin_user_id merch_enabled created_at',
  clubs: 'id name description creator_id school_id affiliation_status created_at',
  club_memberships: 'id club_id user_id role joined_at',
  club_posts: 'id club_id user_id body created_at',
  reels: 'id user_id title description subject education_level video_url video_low_url thumb_url duration_sec source_kind source_lesson_id transcript_id moderation_status reported created_at',
  courses: 'id title education_level subject topic description credit_hours is_official teacher_id classroom_id price_cedis created_at',
  classrooms: 'id teacher_id title subject education_level description is_paid price_cedis is_public created_at',
  lessons: 'id classroom_id course_id title content_type content_markdown video_url video_low_url transcript_id duration_sec order created_at',
  tests: 'id title exam_type subject education_level kind duration_minutes question_count creator_id classroom_id is_public review_status created_at',
  test_questions: 'id test_id order question_markdown options correct_answer solution_markdown marks kind',
  marketplace_items: 'id kind title description price_cedis cover_url file_url school_id seller_id seller_kind moderation_status created_at',
  news_posts: 'id title body_markdown category is_pinned created_at created_by_user_id',
  events: 'id title description starts_at ends_at kind school_id reminder_sent created_at',
  competitions: 'id title mode status level start_at end_at round_duration_minutes question_bank_test_ids schools created_at creator_id',
  leaderboards: 'id scope user_id school_id metric score period updated_at',
  long_form_posts: 'id user_id title body_markdown cover_image_url visibility tags status created_at updated_at reported',
  research_projects: 'id user_id title level kind status member_ids created_at updated_at',
  project_archive_entries: 'id title level kind subject school_name year author_name abstract_markdown file_url moderation_status created_at',
  library_items: 'id user_id item_id purchased_at',
  orders: 'id buyer_id items total_cedis currency payment_method status provider_ref created_at',
  ledger_entries: 'id type user_id amount_cedis reference_id note created_at',
  creator_scores: 'id user_id period views watch_minutes likes shares enrollments score allocated_cedis created_at',
  payouts: 'id user_id amount_cedis momo_number momo_provider status reviewed_by reviewed_at note created_at',
  teacher_verifications: 'id user_id tier statement school_id status reviewed_by created_at reviewed_at',
  guardian_consents: 'id user_id guardian_name guardian_phone status consented_at created_at',
  admin_audit_log: 'id actor_user_id action target_type target_id detail created_at',
  reports: 'id reporter_id target_type target_id reason status created_at',
  notifications: 'id user_id kind title body read created_at',
  transcripts: 'id video_id video_kind language segments status created_at',
  live_sessions: 'id classroom_id teacher_id title is_public status started_at ended_at viewer_count video_url recording_lesson_id created_at',
  qa_questions: 'id user_id title body_markdown subject education_level image_url status created_at reported',
  qa_answers: 'id question_id user_id body_markdown is_teacher_answer verified upvotes created_at',
  reel_comments: 'id reel_id user_id body created_at reported',
  follows: 'id follower_id following_id following_kind created_at',
  engagement_events: 'id user_id target_type target_id event_type weight created_at',
  course_progress: 'id course_id user_id lesson_progress completed_at streak_days last_visited_at percent_complete',
}

// Custom root field overrides for tables with custom_root_fields in metadata.
// The keys match DB table names; values override the default Hasura naming.
const ROOT: Partial<Record<TableName, { select: string; byPk: string; insertOne: string; updateByPk: string }>> = {
  users: { select: 'user_profiles', byPk: 'user_profile', insertOne: 'insert_user_profile', updateByPk: 'update_user_profile' },
}

const PK: Record<TableName, string> = {
  users: 'id', schools: 'id', school_claims: 'id', school_join_applications: 'id', clubs: 'id',
  club_memberships: 'id', club_posts: 'id', classrooms: 'id', enrollments: 'id', lessons: 'id',
  courses: 'id', course_progress: 'id', academic_years: 'id', terms_or_semesters: 'id', grades: 'id',
  gpa_summaries: 'id', qa_questions: 'id', qa_answers: 'id', reels: 'id', reel_comments: 'id',
  follows: 'id', engagement_events: 'id', long_form_posts: 'id', post_subscriptions: 'id',
  research_projects: 'id', research_sources: 'id', research_outline_items: 'id', project_archive_entries: 'id',
  tests: 'id', test_questions: 'id', test_attempts: 'id', answer_verifications: 'id', competitions: 'id',
  competition_entries: 'id', leaderboards: 'id', news_posts: 'id', events: 'id', marketplace_items: 'id',
  orders: 'id', library_items: 'id', subscriptions: 'id', ledger_entries: 'id', creator_scores: 'id',
  payouts: 'id', teacher_verifications: 'id', guardian_consents: 'id', documents: 'id', admin_audit_log: 'id',
  reports: 'id', notifications: 'id', transcripts: 'id', live_sessions: 'id', whiteboard_snapshots: 'id',
}

async function all<T>(table: TableName, where = '{}', orderBy?: string): Promise<T[]> {
  const root = ROOT[table]?.select ?? table
  const q = `query($where: ${table}_bool_exp) { ${root}(where: $where${orderBy ? `, order_by: ${orderBy}` : ''}) { ${FIELDS[table]} } }`
  return gql<Record<string, T[]>>(q, { where: JSON.parse(where) }).then((d) => d[root] ?? [])
}

async function byPk<T>(table: TableName, id: ID): Promise<T | undefined> {
  const pk = PK[table]
  const root = ROOT[table]?.byPk ?? `${table}_by_pk`
  const q = `query($id: uuid!) { ${root}(${pk}: $id) { ${FIELDS[table]} } }`
  return gql<Record<string, T | undefined>>(q, { id }).then((d) => d[root])
}

async function insertOne<T>(table: TableName, obj: Record<string, unknown>): Promise<T> {
  const root = ROOT[table]?.insertOne ?? `insert_${table}_one`
  const q = `mutation($obj: ${table}_insert_input!) { ${root}(object: $obj) { ${FIELDS[table]} } }`
  return gql<Record<string, T>>(q, { obj }).then((d) => d[root])
}

async function updateOne<T>(table: TableName, id: ID, patch: Record<string, unknown>): Promise<T> {
  const pk = PK[table]
  const root = ROOT[table]?.updateByPk ?? `update_${table}_by_pk`
  const q = `mutation($id: uuid!, $patch: ${table}_set_input!) { ${root}(pk_columns: { ${pk}: $id }, _set: $patch) { ${FIELDS[table]} } }`
  return gql<Record<string, T>>(q, { id, patch }).then((d) => d[root])
}

function camel(o: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(o)) {
    const key = k.replace(/[A-Z]/g, (m) => '_' + m.toLowerCase())
    out[key] = v
  }
  return out
}

function rows<T>(arr: unknown[]): T {
  return arr as T
}

// Converts a GraphQL row (public.users via user_profiles root) into the app's camelCase User.
// Fields with custom_column_names come back as camelCase; unmapped fields stay snake_case.
function mapUser(r: any): User {
  return {
    id: r.id ?? '',
    email: r.email ?? '',
    phone: r.phone ?? '',
    displayName: r.displayName ?? '',
    role: r.role ?? 'skuuldent',
    createdAt: r.createdAt ?? new Date().toISOString(),
    updatedAt: r.updatedAt ?? new Date().toISOString(),
    educationLevel: r.educationLevel ?? 'OTHER',
    schoolId: r.schoolId ?? undefined,
    schoolName: r.schoolName ?? undefined,
    program: r.program ?? undefined,
    dob: r.dob ?? undefined,
    requiresGuardian: Boolean(r.requires_guardian),
    guardian: r.guardian ?? undefined,
    guardianConsentStatus: r.guardian_consent_status ?? 'not_required',
    teacherVerificationTier: r.teacher_verification_tier ?? 'none',
    teacherVerificationReason: r.teacher_verification_reason ?? undefined,
    payoutBalanceLimitCedis: Number(r.payout_balance_limit_cedis ?? 0),
    payoutBalance: Number(r.payout_balance ?? 0),
    contentReviewPriority: r.content_review_priority ?? 'normal',
    avatarUrl: r.avatarUrl ?? undefined,
    bio: r.bio ?? undefined,
    localLanguage: r.local_language ?? undefined,
    onboarded: Boolean(r.onboarded),
    emailVerified: Boolean(r.emailVerified),
    subscribed: Boolean(r.subscribed),
    locale: r.locale ?? 'en',
    isAnonymous: Boolean(r.isAnonymous),
    defaultRole: r.defaultRole ?? 'user',
    roles: Array.isArray(r.roles) ? r.roles : ['user'],
    metadata: (typeof r.metadata === 'object' && r.metadata !== null) ? r.metadata : {},
    phoneNumber: r.phoneNumber ?? null,
    phoneNumberVerified: Boolean(r.phoneNumberVerified),
    activeMfaType: r.activeMfaType ?? null,
    disabled: Boolean(r.disabled),
    lastSeen: r.lastSeen ?? null,
    isProfileComplete: Boolean(r.isProfileComplete),
  }
}

// ------------------------------ PROVIDER ------------------------------------

export function createNhostProvider(): DataProvider {
  return new NhostProvider()
}

class NhostProvider implements DataProvider {
  readonly kind = 'nhost' as const

  private isAdmin(): boolean {
    const admin = sessionStorage.getItem('skuul.admin.session')
    return Boolean(admin)
  }

  private getAdminUser(): string {
    return JSON.parse(sessionStorage.getItem('skuul.admin.session') ?? '{}').adminUserId ?? 'user_auntie'
  }

  private async audit(actor: string, action: string, targetType?: string, targetId?: ID, detail?: string) {
    try {
      await insertOne('admin_audit_log', { actor_user_id: actor, action, target_type: targetType, target_id: targetId, detail, created_at: new Date().toISOString() })
    } catch {
      /* audit must never break the main flow */
    }
  }

  // ============================= AUTH =======================================

  async registerBasic(input: SignupBasicInput) {
    try {
      const res = await getClient().auth.signUp({
        email: input.email,
        password: input.password,
        options: { displayName: input.displayName, metadata: { phone: input.phone ?? '' }, redirectTo: 'https://skuul.ashonlogist.website' },
      })
      if (res.error) return { ok: false, error: errMsg(res.error) }
      const userId = res.session?.user.id ?? ''
      // Send OTP via our custom function
      await callFn('send-otp', { email: input.email })
      return { ok: true, data: { userId, emailVerified: res.session?.user.emailVerified ?? false } }
    } catch (e) {
      return { ok: false, error: errMsg(e) }
    }
  }

  async resendVerification(userId: ID) {
    try {
      const user = getClient().auth.getUser()
      const email = user?.email ?? ''
      if (!email) return { ok: false, error: 'No email found' }
      const res = await callFn('send-otp', { email })
      if (res.error) return { ok: false, error: res.error }
      return { ok: true, data: { ok: true } }
    } catch (e) {
      return { ok: false, error: errMsg(e) }
    }
  }

  async verifyEmail(userId: ID, code: string) {
    try {
      const user = getClient().auth.getUser()
      const email = user?.email ?? ''
      if (!email) return { ok: false, error: 'No email found' }
      const res = await callFn<{ ok: boolean }>('verify-otp', { email, otp: code })
      if (res.error) return { ok: false, error: res.error }
      await getClient().auth.refreshSession()
      return { ok: true, data: { ok: true } }
    } catch (e) {
      return { ok: false, error: errMsg(e) }
    }
  }

  async login(email: string, password: string): Promise<ApiResult<Session>> {
    try {
      const res = await getClient().auth.signIn({ email, password })
      if (res.error) return { ok: false, error: errMsg(res.error) }
      const userId = res.session?.user.id
      if (!userId) return { ok: false, error: 'No session returned' }
      const profile = await this.getProfile(userId)
      if (!profile.ok || !profile.data) return { ok: false, error: 'Could not load profile' }
      return { ok: true, data: { authUserId: userId, user: profile.data } }
    } catch (e) {
      return { ok: false, error: errMsg(e) }
    }
  }

  async logout() {
    await getClient().auth.signOut()
    sessionStorage.removeItem('skuul.admin.session')
  }

  async requestPasswordReset(email: string) {
    const res = await getClient().auth.resetPassword({ email })
    return res.error ? { ok: false, error: errMsg(res.error) } : { ok: true, data: { ok: true } }
  }

  async resetPassword(email: string, token: string, newPassword: string) {
    const res = await getClient().auth.changePassword({ newPassword, ticket: token })
    return res.error ? { ok: false, error: errMsg(res.error) } : { ok: true, data: { ok: true } }
  }

  async getSession(): Promise<ApiResult<Session>> {
    const user = getClient().auth.getUser()
    if (!user) return { ok: false, error: 'No active session' }
    const profile = await this.getProfile(user.id)
    if (!profile.ok || !profile.data) return { ok: false, error: 'No profile' }
    return { ok: true, data: { authUserId: user.id, user: profile.data } }
  }

  async completeEducationProfile(userId: ID, input: EducationProfileInput) {
    return this.updateProfile(userId, { educationLevel: input.educationLevel, schoolId: input.schoolId, schoolName: input.schoolName, program: input.program, dob: input.dob, guardian: input.guardian as never, onboarded: !input.dob })
  }

  async submitTeacherVerification(userId: ID, input: TeacherVerificationInput) {
    try {
      const u = await updateOne<User>('users', userId, { teacher_verification_tier: 'self_attested', teacher_verification_reason: input.statement, content_review_priority: 'low', payout_balance_limit_cedis: 200, role: 'teacher', onboarded: true })
      await insertOne('teacher_verifications', { user_id: userId, tier: 'self_attested', statement: input.statement, school_id: input.schoolId, status: 'probation', created_at: new Date().toISOString() })
      return { ok: true, data: u }
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  }

  async submitGuardianConsent(userId: ID, guardianName: string, guardianPhone: string) {
    try {
      await insertOne('guardian_consents', { user_id: userId, guardian_name: guardianName, guardian_phone: guardianPhone, status: 'pending', created_at: new Date().toISOString() })
      const u = await updateOne<User>('users', userId, { guardian_consent_status: 'pending' })
      return { ok: true, data: u }
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  }

  // ============================= PROFILE ====================================

  async getProfile(userId: ID) {
    try {
      const u = await byPk<any>('users', userId)
      return u ? { ok: true, data: mapUser(u) } : { ok: false, error: 'Not found' }
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  }

  async updateProfile(userId: ID, patch: Partial<User>) {
    try {
      const u = await updateOne<any>('users', userId, camel(patch as Record<string, unknown>))
      return { ok: true, data: mapUser(u) }
    } catch (e) {
      return { ok: false, error: (e as Error).message }
    }
  }

  async searchUsers(query: string) {
    const users = await all<any>('users', `{ _or: [{displayName: {_ilike: "%${query}%"}}, {email: {_ilike: "%${query}%"}}] }`)
    return { ok: true, data: users.map(mapUser) }
  }

  async listNotifications(userId: ID) {
    const ns = await all<AppNotification>('notifications', `{ user_id: { _eq: "${userId}" } }`)
    return { ok: true, data: ns }
  }

  async markNotificationRead(userId: ID, notificationId: ID) {
    await updateOne('notifications', notificationId, { read: true })
    return { ok: true, data: { ok: true } }
  }

  // ============================= SCHOOLS ====================================

  async listSchools() {
    const schools = await all<School>('schools', '{}')
    return { ok: true, data: schools }
  }

  async getSchool(id: ID) {
    const s = await byPk<School>('schools', id)
    return s ? { ok: true, data: s } : { ok: false, error: 'Not found' }
  }

  async createSchool(creatorId: ID, input: Partial<School>) {
    const s = await insertOne<School>('schools', { ...camel(input as Record<string, unknown>), admin_user_id: creatorId, verification_tier: 'community', created_at: new Date().toISOString() })
    return { ok: true, data: s }
  }

  async requestSchoolClaim(claimantId: ID, schoolId: ID, evidenceType: string, proofNote: string) {
    const c = await insertOne('school_claims', { school_id: schoolId, claimant_user_id: claimantId, evidence_type: evidenceType, proof_note: proofNote, status: 'pending', created_at: new Date().toISOString() })
    return { ok: true, data: c as never }
  }

  async listSchoolClaims(status?: string) {
    const claims = await all('school_claims', status ? `{ status: { _eq: "${status}" } }` : '{}')
    return { ok: true, data: claims as never }
  }

  async reviewSchoolClaim(claimId: ID, approve: boolean, reviewerId: ID) {
    await this.audit(reviewerId, 'school.claim.review', 'school_claim', claimId, approve ? 'approved' : 'rejected')
    const c = await updateOne('school_claims', claimId, { status: approve ? 'approved' : 'rejected', reviewed_at: new Date().toISOString() })
    return { ok: true, data: c as never }
  }

  async applyToJoinSchool(userId: ID, schoolId: ID) {
    const app = await insertOne('school_join_applications', { school_id: schoolId, user_id: userId, status: 'pending', created_at: new Date().toISOString() })
    return { ok: true, data: app as never }
  }

  async listJoinApplications(schoolId?: ID, status?: string) {
    const apps = await all('school_join_applications', `${schoolId ? `school_id: { _eq: "${schoolId}" }` : ''}${status ? `, status: { _eq: "${status}" }` : ''}`)
    return { ok: true, data: apps as never }
  }

  async reviewJoinApplication(applicationId: ID, accept: boolean, reviewerId: ID) {
    await this.audit(reviewerId, 'school.join.review', 'school_join_application', applicationId)
    const app = await updateOne('school_join_applications', applicationId, { status: accept ? 'accepted' : 'rejected', reviewed_at: new Date().toISOString() })
    return { ok: true, data: app as never }
  }

  async listMySchoolApplications(userId: ID) {
    const apps = await all('school_join_applications', `{ user_id: { _eq: "${userId}" } }`)
    return { ok: true, data: apps as never }
  }

  async setSchoolAdmin(schoolId: ID, userId: ID, actorId: ID) {
    await this.audit(actorId, 'school.admin.set', 'school', schoolId)
    const s = await updateOne<School>('schools', schoolId, { admin_user_id: userId })
    return { ok: true, data: s }
  }

  async promoteSchoolTier(schoolId: ID, tier: 'none' | 'community' | 'official', actorId: ID) {
    await this.audit(actorId, 'school.tier.set', 'school', schoolId, tier)
    const s = await updateOne<School>('schools', schoolId, { verification_tier: tier, official_badge: tier === 'official' })
    return { ok: true, data: s }
  }

  // ==================== ACADEMIC CALENDAR ====================================

  async listAcademicYears(schoolId: ID) {
    const years = await all('academic_years', `{ school_id: { _eq: "${schoolId}" } }`)
    return { ok: true, data: years as never }
  }

  async createAcademicYear(schoolId: ID, actorId: ID, input: { name: string; startDate: string; endDate: string }) {
    await this.audit(actorId, 'academic_year.create', 'academic_year')
    const year = await insertOne('academic_years', { school_id: schoolId, name: input.name, start_date: input.startDate, end_date: input.endDate, created_at: new Date().toISOString() })
    return { ok: true, data: year as never }
  }

  async listTerms(schoolId: ID, yearId?: ID) {
    const terms = await all('terms_or_semesters', `{ school_id: { _eq: "${schoolId}" }${yearId ? `, academic_year_id: { _eq: "${yearId}" }` : ''} }`)
    return { ok: true, data: terms as never }
  }

  async createTerm(schoolId: ID, actorId: ID, input: { academicYearId: ID; name: string; kind: 'term' | 'semester'; startDate: string; endDate: string }) {
    await this.audit(actorId, 'term.create', 'term')
    const term = await insertOne('terms_or_semesters', { school_id: schoolId, academic_year_id: input.academicYearId, name: input.name, kind: input.kind, start_date: input.startDate, end_date: input.endDate, created_at: new Date().toISOString() })
    return { ok: true, data: term as never }
  }

  async listGrades(userId: ID) {
    const grades = await all<any>('grades', `{ user_id: { _eq: "${userId}" } }`)
    return { ok: true, data: grades }
  }

  async addGrade(actorId: ID, input: Partial<any>) {
    await this.audit(actorId, 'grade.add', 'grade')
    const grade = await insertOne('grades', { ...camel(input), created_at: new Date().toISOString() })
    return { ok: true, data: grade as never }
  }

  async listGpaSummaries(userId: ID) {
    const s = await all('gpa_summaries', `{ user_id: { _eq: "${userId}" } }`)
    return { ok: true, data: s as never }
  }

  async computeTranscript(userId: ID) {
    // Transcript aggregation (aggregate/GPA) runs in the client from fetched
    // grades + calendar so the math stays single-sourced in lib/grades.ts.
    const grades = (await this.listGrades(userId)).data ?? []
    const user = (await this.getProfile(userId)).data
    const schoolId = user?.schoolId ?? grades[0]?.school_id
    const years = schoolId ? (await this.listAcademicYears(schoolId)).data ?? [] : []
    const terms = schoolId ? (await this.listTerms(schoolId)).data ?? [] : []
    const result: TranscriptData = {
      userId,
      educationLevel: user?.educationLevel ?? 'SHS',
      years: years.map((y: any) => ({
        year: { id: y.id, schoolId, name: y.name, startDate: y.start_date, endDate: y.end_date, createdAt: y.created_at },
        terms: terms.filter((t: any) => t.academic_year_id === y.id).map((t: any) => ({
          term: { id: t.id, academicYearId: t.academic_year_id, schoolId, name: t.name, kind: t.kind, startDate: t.start_date, endDate: t.end_date, createdAt: t.created_at },
          grades: grades.filter((g: any) => g.term_or_semester_id === t.id) as never,
        })),
      })),
      computedAt: new Date().toISOString(),
    }
    return { ok: true, data: result }
  }

  // ============================= CLUBS ======================================

  async listClubs(filters?: { schoolId?: any }) {
    const where = filters?.schoolId ? `{ school_id: { _eq: "${filters.schoolId}" } }` : '{}'
    const clubs = await all<Club>('clubs', where)
    return { ok: true, data: clubs }
  }

  async getClub(id: ID) {
    const club = await byPk<Club>('clubs', id)
    if (!club) return { ok: false, error: 'Club not found' }
    return { ok: true, data: club }
  }

  async createClub(userId: ID, input: Partial<any>) {
    const club = await insertOne<Club>('clubs', {
      name: input.name ?? 'New club',
      description: input.description ?? '',
      creator_id: userId,
      school_id: input.schoolId ?? null,
      affiliation_status: input.affiliationStatus ?? 'pending_school_approval',
    })
    return { ok: true, data: club }
  }

  async joinClub(userId: ID, clubId: ID) {
    const membership = await insertOne<any>('club_memberships', { club_id: clubId, user_id: userId, role: 'member', joined_at: new Date().toISOString() })
    return { ok: true, data: membership }
  }

  async listClubMembers(clubId: ID) {
    const members = await all<any>('club_memberships', `{ club_id: { _eq: "${clubId}" } }`)
    return { ok: true, data: members }
  }

  async listClubPosts(clubId: ID) {
    const posts = await all<ClubPost>('club_posts', `{ club_id: { _eq: "${clubId}" } }`)
    return { ok: true, data: posts.sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }
  }

  async postToClub(userId: ID, clubId: ID, body: string) {
    const post = await insertOne<ClubPost>('club_posts', { club_id: clubId, user_id: userId, body, created_at: new Date().toISOString() })
    return { ok: true, data: post }
  }

  // ============================= COURSES ====================================

  async listCourses(filters?: { level?: any; subject?: string; onlyOfficial?: boolean }) {    const where = `${filters?.level ? `education_level: { _eq: "${filters.level}" }` : ''}${filters?.subject ? `, subject: { _eq: "${filters.subject}" }` : ''}`
    const courses = await all<Course>('courses', `{ ${where} }`)
    const withLessons = await Promise.all(courses.map(async (c) => ({ ...c, lessons: (await all('lessons', `{ course_id: { _eq: "${c.id}" } }`)) as never })))
    return { ok: true, data: withLessons }
  }

  async getCourse(id: ID) {
    const c = await byPk<Course>('courses', id)
    if (!c) return { ok: false, error: 'Not found' }
    return { ok: true, data: { ...c, lessons: (await all('lessons', `{ course_id: { _eq: "${id}" } }`)) as never } }
  }

  async createCourse(creatorId: ID, input: Partial<Course>) {
    const c = await insertOne<Course>('courses', { ...camel(input as Record<string, unknown>), teacher_id: creatorId, created_at: new Date().toISOString() })
    return { ok: true, data: c }
  }

  async addLessonToCourse(courseId: ID, actorId: ID, input: Partial<any>) {
    const order = (await all('lessons', `{ course_id: { _eq: "${courseId}" } }`)).length + 1
    const lesson = await insertOne('lessons', { ...camel(input), course_id: courseId, order, created_at: new Date().toISOString() })
    return { ok: true, data: lesson as never }
  }

  async getCourseProgress(userId: ID, courseId: ID) {
    const p = await all<CourseProgress>('course_progress', `{ user_id: { _eq: "${userId}" }, course_id: { _eq: "${courseId}" } }`)
    return p[0] ? { ok: true, data: p[0] } : { ok: false, error: 'No progress yet' }
  }

  async updateLessonProgress(userId: ID, courseId: ID, lessonId: ID, completed: boolean) {
    const existing = (await this.getCourseProgress(userId, courseId)).data
    const lp = { ...(existing?.lessonProgress ?? {}) }
    lp[lessonId] = { completed, lastVisitedAt: new Date().toISOString() }
    const lessons = await all('lessons', `{ course_id: { _eq: "${courseId}" } }`)
    const done = Object.values(lp).filter((x: any) => x.completed).length
    const percent = lessons.length ? Math.round((done / lessons.length) * 100) : 0
    const streak = existing?.streakDays ?? 0
    const p = existing
      ? await updateOne<CourseProgress>('course_progress', existing.id, { lesson_progress: lp, streak_days: completed ? streak + 1 : streak, percent_complete: percent, last_visited_at: new Date().toISOString() })
      : await insertOne<CourseProgress>('course_progress', { user_id: userId, course_id: courseId, lesson_progress: lp, streak_days: completed ? 1 : 0, percent_complete: percent, last_visited_at: new Date().toISOString() })
    return { ok: true, data: p }
  }

  // ============================ CLASSROOMS ===================================

  async listClassrooms(filters?: { level?: any; subject?: string }) {
    const classrooms = await all<Classroom>('classrooms', `{ ${filters?.level ? `education_level: { _eq: "${filters.level}" }` : ''}${filters?.subject ? `, subject: { _eq: "${filters.subject}" }` : ''} }`)
    return { ok: true, data: classrooms }
  }

  async getClassroom(id: ID) {
    const c = await byPk<Classroom>('classrooms', id)
    return c ? { ok: true, data: c } : { ok: false, error: 'Not found' }
  }

  async createClassroom(teacherId: ID, input: Partial<Classroom>) {
    const c = await insertOne<Classroom>('classrooms', { ...camel(input as Record<string, unknown>), teacher_id: teacherId, created_at: new Date().toISOString() })
    return { ok: true, data: c }
  }

  async enroll(userId: ID, classroomId: ID, paymentMethod?: string) {
    const c = await this.getClassroom(classroomId)
    if (!c.data) return { ok: false, error: 'Not found' }
    if (c.data.isPaid && c.data.priceCedis > 0) {
      if (!paymentMethod) return { ok: false, error: 'Choose a payment method' }
      const payments = getPaymentsProvider()
      const init = await payments.initPayment({ method: paymentMethod as never, amountCedis: c.data.priceCedis, currency: 'GHS', email: '', metadata: { description: c.data.title } })
      if (!init.ok) return { ok: false, error: init.error }
    }
    const e = await insertOne('enrollments', { classroom_id: classroomId, user_id: userId, status: 'active', created_at: new Date().toISOString() })
    return { ok: true, data: e as never }
  }

  async listEnrollments(classroomId: ID) {
    const es = await all('enrollments', `{ classroom_id: { _eq: "${classroomId}" } }`)
    return { ok: true, data: es as never }
  }

  async listMyEnrollments(userId: ID) {
    const es = await all('enrollments', `{ user_id: { _eq: "${userId}" }, status: { _eq: "active" } }`)
    return { ok: true, data: es as never }
  }

  async addLessonToClassroom(classroomId: ID, actorId: ID, input: Partial<any>) {
    const order = (await all('lessons', `{ classroom_id: { _eq: "${classroomId}" } }`)).length + 1
    const lesson = await insertOne('lessons', { ...camel(input), classroom_id: classroomId, order, created_at: new Date().toISOString() })
    return { ok: true, data: lesson as never }
  }

  async listClassroomLessons(classroomId: ID) {
    const ls = await all('lessons', `{ classroom_id: { _eq: "${classroomId}" } }`)
    return { ok: true, data: ls as never }
  }

  // ===================== LIVE STREAMING & WHITEBOARD =========================

  async createLiveSession(teacherId: ID, classroomId: ID, input: { title: string; isPublic: boolean }) {
    const s = await insertOne<any>('live_sessions', { classroom_id: classroomId, teacher_id: teacherId, title: input.title, is_public: input.isPublic, status: 'live', started_at: new Date().toISOString(), viewer_count: 0, created_at: new Date().toISOString() })
    return { ok: true, data: s }
  }

  async getLiveSession(id: ID) {
    const s = await byPk<any>('live_sessions', id)
    if (!s) return { ok: false, error: 'Not found' }
    const snaps = (await all('whiteboard_snapshots', `{ session_id: { _eq: "${id}" } }`)).map((x: any) => x.data_url)
    return { ok: true, data: { ...s, whiteboardSnapshots: snaps } }
  }

  async listLiveSessions(classroomId?: ID) {
    const ss = await all<any>('live_sessions', classroomId ? `{ classroom_id: { _eq: "${classroomId}" } }` : '{}')
    return { ok: true, data: ss }
  }

  async endLiveSession(id: ID, options: { recordAsLesson: boolean; clipToReel: boolean }) {
    const s = await updateOne<any>('live_sessions', id, { status: 'ended', ended_at: new Date().toISOString() })
    if (options.recordAsLesson) {
      await insertOne('lessons', { classroom_id: s.classroom_id, title: s.title + ' (recorded)', content_type: 'video', video_url: s.video_url, created_at: new Date().toISOString() })
    }
    if (options.clipToReel) {
      await insertOne('reels', { user_id: s.teacher_id, title: s.title + ' — clip', video_url: s.video_url, subject: 'General', education_level: 'OTHER', moderation_status: 'pending', created_at: new Date().toISOString() })
    }
    return { ok: true, data: s }
  }

  async saveWhiteboardSnapshot(sessionId: ID, dataUrl: string, actorId: ID) {
    await insertOne('whiteboard_snapshots', { session_id: sessionId, data_url: dataUrl, created_at: new Date().toISOString() })
    return { ok: true, data: { ok: true } }
  }

  async listWhiteboardSnapshots(sessionId: ID) {
    const snaps = await all('whiteboard_snapshots', `{ session_id: { _eq: "${sessionId}" } }`)
    return { ok: true, data: snaps.map((s: any) => s.data_url) }
  }

  // ==================== REELS & ENGAGEMENT ===================================

  async listReels(_options?: FeedOptions) {
    const reels = await all<Reel>('reels', `{ moderation_status: { _eq: "approved" } }`, '{created_at: desc}')
    return { ok: true, data: reels }
  }

  async getReel(id: ID) {
    const r = await byPk<Reel>('reels', id)
    return r ? { ok: true, data: r } : { ok: false, error: 'Not found' }
  }

  async uploadReel(userId: ID, input: Partial<Reel>) {
    const r = await insertOne<Reel>('reels', { ...camel(input as Record<string, unknown>), user_id: userId, moderation_status: 'pending', created_at: new Date().toISOString() })
    return { ok: true, data: r }
  }

  async getFeed(userId: ID, options?: FeedOptions) {
    const [reels, follows, events, profile] = await Promise.all([
      this.listReels(options),
      all<Follow>('follows', `{ follower_id: { _eq: "${userId}" } }`),
      all('engagement_events', '{}'),
      this.getProfile(userId),
    ])
    const users = await all('users', '{}')
    const creators = new Map(users.map((u: any) => [u.id, { id: u.id, displayName: u.displayName, avatarUrl: u.avatarUrl }]))
    const ranked = rankFeed(
      { viewer: { id: userId, educationLevel: profile.data?.educationLevel ?? 'SHS', program: profile.data?.program, schoolId: profile.data?.schoolId }, reels: reels.data ?? [], creators, engagementEvents: events as never, follows },
      DEFAULT_WEIGHTS,
      options?.limit ?? 20,
    )
    return { ok: true, data: ranked }
  }

  async likeReel(userId: ID, reelId: ID) {
    await this.logEngagement({ userId, targetType: 'reel', targetId: reelId, eventType: 'like', weight: 1 })
    return { ok: true, data: { ok: true } }
  }

  async commentOnReel(userId: ID, reelId: ID, body: string) {
    const c = await insertOne<ReelComment>('reel_comments', { reel_id: reelId, user_id: userId, body, created_at: new Date().toISOString() })
    return { ok: true, data: c }
  }

  async listReelComments(reelId: ID) {
    const cs = await all<ReelComment>('reel_comments', `{ reel_id: { _eq: "${reelId}" } }`)
    return { ok: true, data: cs }
  }

  async logEngagement(event: Omit<any, 'id' | 'createdAt'>) {
    await insertOne('engagement_events', { ...camel(event), created_at: new Date().toISOString() })
    return { ok: true, data: { ok: true } }
  }

  async listMyReels(userId: ID) {
    const rs = await all<Reel>('reels', `{ user_id: { _eq: "${userId}" } }`, '{created_at: desc}')
    return { ok: true, data: rs }
  }

  async reportContent(reporterId: ID, targetType: string, targetId: ID, reason: string) {
    const r = await insertOne('reports', { reporter_id: reporterId, target_type: targetType, target_id: targetId, reason, status: 'open', created_at: new Date().toISOString() })
    return { ok: true, data: r as never }
  }

  // ============================ FOLLOWS ======================================

  async follow(followerId: ID, followingId: ID, kind: 'creator' | 'long_form' | 'school') {
    const f = await insertOne<Follow>('follows', { follower_id: followerId, following_id: followingId, following_kind: kind, created_at: new Date().toISOString() })
    return { ok: true, data: f }
  }

  async unfollow(followerId: ID, followingId: ID) {
    const q = `mutation($f: uuid!, $g: uuid!) { delete_follows(where: { follower_id: { _eq: $f }, following_id: { _eq: $g } }) { affected_rows } }`
    await gql(q, { f: followerId, g: followingId })
    return { ok: true, data: { ok: true } }
  }

  async isFollowing(followerId: ID, followingId: ID) {
    const fs = await all<Follow>('follows', `{ follower_id: { _eq: "${followerId}" }, following_id: { _eq: "${followingId}" } }`)
    return { ok: true, data: fs.length > 0 }
  }

  async listFollowing(userId: ID) {
    const fs = await all<Follow>('follows', `{ follower_id: { _eq: "${userId}" } }`)
    return { ok: true, data: fs }
  }

  // ============================ HOMEWORK Q&A =================================

  async listQuestions(filters?: { subject?: string; status?: string }) {
    const qs = await all<QaQuestion>('qa_questions', `{ ${filters?.subject ? `subject: { _eq: "${filters.subject}" }` : ''}${filters?.status ? `, status: { _eq: "${filters.status}" }` : ''} }`, '{created_at: desc}')
    return { ok: true, data: qs }
  }

  async getQuestion(id: ID) {
    const q = await byPk<QaQuestion>('qa_questions', id)
    return q ? { ok: true, data: q } : { ok: false, error: 'Not found' }
  }

  async askQuestion(userId: ID, input: Partial<QaQuestion>) {
    const q = await insertOne<QaQuestion>('qa_questions', { ...camel(input as Record<string, unknown>), user_id: userId, status: 'open', created_at: new Date().toISOString() })
    return { ok: true, data: q }
  }

  async listAnswers(questionId: ID) {
    const as = await all<QaAnswer>('qa_answers', `{ question_id: { _eq: "${questionId}" } }`)
    return { ok: true, data: as }
  }

  async answerQuestion(userId: ID, questionId: ID, bodyMarkdown: string) {
    const profile = (await this.getProfile(userId)).data
    const isTeacher = (profile?.teacherVerificationTier ?? 'none') !== 'none'
    const a = await insertOne<QaAnswer>('qa_answers', { question_id: questionId, user_id: userId, body_markdown: bodyMarkdown, is_teacher_answer: isTeacher, verified: false, upvotes: [], created_at: new Date().toISOString() })
    await updateOne('qa_questions', questionId, { status: 'answered' })
    return { ok: true, data: a }
  }

  async upvoteAnswer(userId: ID, answerId: ID) {
    const a = await byPk<QaAnswer>('qa_answers', answerId)
    if (!a) return { ok: false, error: 'Not found' }
    const up = a.upvotes ?? []
    if (!up.includes(userId)) up.push(userId)
    const updated = await updateOne<QaAnswer>('qa_answers', answerId, { upvotes: up })
    return { ok: true, data: updated }
  }

  async listMyQuestions(userId: ID) {
    const qs = await all<QaQuestion>('qa_questions', `{ user_id: { _eq: "${userId}" } }`)
    return { ok: true, data: qs }
  }

  // ============================ LONG-FORM POSTS ==============================

  async listPosts(filters?: { authorId?: ID; includeDrafts?: boolean }) {
    const ps = await all<LongFormPost>('long_form_posts', `{ ${filters?.authorId ? `user_id: { _eq: "${filters.authorId}" }` : ''}${filters?.includeDrafts ? '' : ', status: { _eq: "published" }'} }`, '{created_at: desc}')
    return { ok: true, data: ps }
  }

  async getPost(id: ID) {
    const p = await byPk<LongFormPost>('long_form_posts', id)
    return p ? { ok: true, data: p } : { ok: false, error: 'Not found' }
  }

  async createPost(userId: ID, input: Partial<LongFormPost>) {
    const p = await insertOne<LongFormPost>('long_form_posts', { ...camel(input as Record<string, unknown>), user_id: userId, status: input.status ?? 'published', created_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    return { ok: true, data: p }
  }

  async updatePost(postId: ID, patch: Partial<LongFormPost>) {
    const p = await updateOne<LongFormPost>('long_form_posts', postId, { ...camel(patch as Record<string, unknown>), updated_at: new Date().toISOString() })
    return { ok: true, data: p }
  }

  async subscribeToAuthor(subscriberId: ID, authorId: ID) {
    const s = await insertOne('post_subscriptions', { subscriber_id: subscriberId, author_id: authorId, created_at: new Date().toISOString() })
    return { ok: true, data: s as never }
  }

  async unsubscribeFromAuthor(subscriberId: ID, authorId: ID) {
    const q = `mutation($s: uuid!, $a: uuid!) { delete_post_subscriptions(where: { subscriber_id: { _eq: $s }, author_id: { _eq: $a } }) { affected_rows } }`
    await gql(q, { s: subscriberId, a: authorId })
    return { ok: true, data: { ok: true } }
  }

  async listSubscribers(authorId: ID) {
    const ss = await all('post_subscriptions', `{ author_id: { _eq: "${authorId}" } }`)
    return { ok: true, data: ss as never }
  }

  async isSubscribed(subscriberId: ID, authorId: ID) {
    const ss = await all('post_subscriptions', `{ subscriber_id: { _eq: "${subscriberId}" }, author_id: { _eq: "${authorId}" } }`)
    return { ok: true, data: ss.length > 0 }
  }

  // ============================ RESEARCH =====================================

  async listProjects(userId: ID) {
    const ps = await all<ResearchProject>('research_projects', `{ _or: [{user_id: { _eq: "${userId}" }}, {member_ids: { _contains: ["${userId}"] }}] }`)
    return { ok: true, data: ps }
  }

  async getProject(id: ID) {
    const p = await byPk<ResearchProject>('research_projects', id)
    return p ? { ok: true, data: p } : { ok: false, error: 'Not found' }
  }

  async createProject(userId: ID, input: Partial<ResearchProject>) {
    const p = await insertOne<ResearchProject>('research_projects', { ...camel(input as Record<string, unknown>), user_id: userId, member_ids: [userId], created_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    return { ok: true, data: p }
  }

  async updateProject(id: ID, patch: Partial<ResearchProject>) {
    const p = await updateOne<ResearchProject>('research_projects', id, { ...camel(patch as Record<string, unknown>), updated_at: new Date().toISOString() })
    return { ok: true, data: p }
  }

  async addSource(projectId: ID, input: Partial<any>) {
    const s = await insertOne('research_sources', { ...camel(input), project_id: projectId, created_at: new Date().toISOString() })
    return { ok: true, data: s as never }
  }

  async removeSource(projectId: ID, sourceId: ID) {
    const q = `mutation($id: uuid!) { delete_research_sources_by_pk(id: $id) { id } }`
    await gql(q, { id: sourceId })
    return { ok: true, data: { ok: true } }
  }

  async listSources(projectId: ID) {
    const ss = await all('research_sources', `{ project_id: { _eq: "${projectId}" } }`)
    return { ok: true, data: ss as never }
  }

  async addOutlineItem(projectId: ID, input: Partial<any>) {
    const order = (await all('research_outline_items', `{ project_id: { _eq: "${projectId}" } }`)).length + 1
    const item = await insertOne('research_outline_items', { ...camel(input), project_id: projectId, order })
    return { ok: true, data: item as never }
  }

  async listOutline(projectId: ID) {
    const os = await all('research_outline_items', `{ project_id: { _eq: "${projectId}" } }`, '{order: asc}')
    return { ok: true, data: os as never }
  }

  async listArchive(filters?: { level?: any; kind?: string }) {
    const es = await all<ProjectArchiveEntry>('project_archive_entries', `{ moderation_status: { _eq: "published" }${filters?.level ? `, level: { _eq: "${filters.level}" }` : ''}${filters?.kind ? `, kind: { _eq: "${filters.kind}" }` : ''} }`, '{created_at: desc}')
    return { ok: true, data: es }
  }

  async getArchiveEntry(id: ID) {
    const e = await byPk<ProjectArchiveEntry>('project_archive_entries', id)
    return e ? { ok: true, data: e } : { ok: false, error: 'Not found' }
  }

  async submitToArchive(userId: ID, input: Partial<ProjectArchiveEntry>) {
    const e = await insertOne<ProjectArchiveEntry>('project_archive_entries', { ...camel(input as Record<string, unknown>), moderation_status: 'pending', created_at: new Date().toISOString() })
    return { ok: true, data: e }
  }

  // ============================ TESTS ========================================

  async listTests(filters?: { examType?: string; subject?: string; level?: any; includeClassroom?: boolean }) {
    const ts = await all('tests', `{ ${filters?.examType ? `exam_type: { _eq: "${filters.examType}" }` : ''}${filters?.subject ? `, subject: { _eq: "${filters.subject}" }` : ''}${filters?.level ? `, education_level: { _eq: "${filters.level}" }` : ''} }`, '{created_at: desc}')
    return { ok: true, data: ts as never }
  }

  async getTest(id: ID) {
    const t = await byPk<any>('tests', id)
    return t ? { ok: true, data: t } : { ok: false, error: 'Not found' }
  }

  async createTest(creatorId: ID, input: Partial<any>) {
    const t = await insertOne('tests', { ...camel(input), creator_id: creatorId, review_status: 'pending_review', created_at: new Date().toISOString() })
    return { ok: true, data: t as never }
  }

  async addQuestion(testId: ID, input: Partial<any>) {
    const order = (await all('test_questions', `{ test_id: { _eq: "${testId}" } }`)).length + 1
    const q = await insertOne('test_questions', { ...camel(input), test_id: testId, order })
    return { ok: true, data: q as never }
  }

  async listTestQuestions(testId: ID) {
    const qs = await all<any>('test_questions', `{ test_id: { _eq: "${testId}" } }`, '{order: asc}')
    return { ok: true, data: qs }
  }

  async startAttempt(userId: ID, testId: ID) {
    const a = await insertOne('test_attempts', { test_id: testId, user_id: userId, started_at: new Date().toISOString(), answers: {}, score: 0, max_score: 0, auto_graded: false, created_at: new Date().toISOString() })
    return { ok: true, data: a as never }
  }

  async submitAttempt(attemptId: ID, answers: Record<string, string>) {
    const attempt = await byPk<any>('test_attempts', attemptId)
    if (!attempt) return { ok: false, error: 'Not found' }
    const questions = (await this.listTestQuestions(attempt.test_id)).data ?? []
    let score = 0
    let maxScore = 0
    let auto = true
    for (const q of questions) {
      maxScore += q.marks
      if (q.kind === 'objective' && q.correct_answer) {
        if (answers[q.id] && answers[q.id].trim() === q.correct_answer.trim()) score += q.marks
      } else {
        auto = false
      }
    }
    const submitted = await updateOne('test_attempts', attemptId, { answers, submitted_at: new Date().toISOString(), score, max_score: maxScore, auto_graded: auto })
    return { ok: true, data: submitted as never }
  }

  async listAttempts(userId: ID, testId?: ID) {
    const as = await all('test_attempts', `{ user_id: { _eq: "${userId}" }${testId ? `, test_id: { _eq: "${testId}" }` : ''} }`)
    return { ok: true, data: as as never }
  }

  async getAttempt(id: ID) {
    const a = await byPk<any>('test_attempts', id)
    return a ? { ok: true, data: a } : { ok: false, error: 'Not found' }
  }

  async verifyAnswer(verifierId: ID, targetType: 'qa_answer' | 'test_question', targetId: ID, verified: boolean, note?: string) {
    await this.audit(verifierId, 'answer.verify', targetType, targetId, verified ? 'verified' : 'revoked')
    const v = await insertOne('answer_verifications', { target_type: targetType, target_id: targetId, verifier_id: verifierId, verified, note, created_at: new Date().toISOString() })
    if (targetType === 'qa_answer') {
      await updateOne('qa_answers', targetId, { verified })
    }
    return { ok: true, data: v as never }
  }

  // ==================== COMPETITIONS & LEADERBOARDS ==========================

  async listCompetitions() {
    const cs = await all('competitions', '{}', '{created_at: desc}')
    return { ok: true, data: cs as never }
  }

  async getCompetition(id: ID) {
    const c = await byPk<any>('competitions', id)
    return c ? { ok: true, data: c } : { ok: false, error: 'Not found' }
  }

  async createCompetition(creatorId: ID, input: Partial<any>) {
    const c = await insertOne('competitions', { ...camel(input), creator_id: creatorId, created_at: new Date().toISOString() })
    return { ok: true, data: c as never }
  }

  async submitCompetitionEntry(userId: ID, competitionId: ID, schoolId: ID, answers: Record<string, string>) {
    const comp = (await this.getCompetition(competitionId)).data
    let score = 0
    for (const testId of comp?.questionBankTestIds ?? []) {
      const questions = (await this.listTestQuestions(testId)).data ?? []
      for (const q of questions) {
        if (q.correct_answer && answers[q.id] && answers[q.id].trim() === q.correct_answer.trim()) score += q.marks
      }
    }
    const entry = await insertOne('competition_entries', { competition_id: competitionId, school_id: schoolId, score, answered_questions: Object.keys(answers), created_at: new Date().toISOString() })
    return { ok: true, data: entry as never }
  }

  async listLeaderboards(scope: 'school' | 'individual', metric = 'overall') {
    const ls = await all<LeaderboardRow>('leaderboards', `{ scope: { _eq: "${scope}" }, metric: { _eq: "${metric}" } }`)
    return { ok: true, data: ls.sort((a, b) => b.score - a.score) }
  }

  // ============================ NEWS & EVENTS ================================

  async listNews() {
    const ns = await all('news_posts', '{}', '{created_at: desc}')
    return { ok: true, data: ns as never }
  }

  async createNews(creatorId: ID, input: Partial<any>) {
    const n = await insertOne('news_posts', { ...camel(input), created_by_user_id: creatorId, created_at: new Date().toISOString() })
    return { ok: true, data: n as never }
  }

  async listEvents(filters?: { kind?: string; schoolId?: ID }) {
    const es = await all('events', `{ ${filters?.kind ? `kind: { _eq: "${filters.kind}" }` : ''}${filters?.schoolId ? `, school_id: { _eq: "${filters.schoolId}" }` : ''} }`, '{starts_at: asc}')
    return { ok: true, data: es as never }
  }

  async createEvent(creatorId: ID, input: Partial<any>) {
    const e = await insertOne('events', { ...camel(input), created_at: new Date().toISOString() })
    return { ok: true, data: e as never }
  }

  // ============================ MARKETPLACE ==================================

  async listMarketplace(filters?: { kind?: 'textbook' | 'merch'; schoolId?: ID }) {
    const ms = await all<MarketplaceItem>('marketplace_items', `{ moderation_status: { _eq: "approved" }${filters?.kind ? `, kind: { _eq: "${filters.kind}" }` : ''}${filters?.schoolId ? `, school_id: { _eq: "${filters.schoolId}" }` : ''} }`, '{created_at: desc}')
    return { ok: true, data: ms }
  }

  async getItem(id: ID) {
    const m = await byPk<MarketplaceItem>('marketplace_items', id)
    return m ? { ok: true, data: m } : { ok: false, error: 'Not found' }
  }

  async createItem(sellerId: ID, input: Partial<MarketplaceItem>) {
    const m = await insertOne<MarketplaceItem>('marketplace_items', { ...camel(input as Record<string, unknown>), seller_id: sellerId, moderation_status: 'pending', created_at: new Date().toISOString() })
    return { ok: true, data: m }
  }

  async purchase(userId: ID, itemId: ID, paymentMethod: string) {
    const item = (await this.getItem(itemId)).data
    if (!item) return { ok: false, error: 'Item not found' }
    const profile = (await this.getProfile(userId)).data
    if (item.priceCedis > 0) {
      const payments = getPaymentsProvider()
      const init = await payments.initPayment({ method: paymentMethod as never, amountCedis: item.priceCedis, currency: 'GHS', email: profile?.email ?? '', metadata: { description: item.title } })
      if (!init.ok) return { ok: false, error: init.error ?? 'Payment failed' }
    }
    const order = await insertOne<Order>('orders', { buyer_id: userId, items: [{ itemId, qty: 1, unitPriceCedis: item.priceCedis }], total_cedis: item.priceCedis, currency: 'GHS', payment_method: paymentMethod, status: 'paid', created_at: new Date().toISOString() })
    await insertOne('library_items', { user_id: userId, item_id: itemId, purchased_at: new Date().toISOString() })
    await insertOne('ledger_entries', { type: 'purchase', user_id: userId, amount_cedis: -item.priceCedis, note: item.title, reference_id: order.id, created_at: new Date().toISOString() })
    return { ok: true, data: order }
  }

  async listMyLibrary(userId: ID) {
    const ls = await all<LibraryItem>('library_items', `{ user_id: { _eq: "${userId}" } }`)
    return { ok: true, data: ls }
  }

  async listOrders(userId: ID) {
    const os = await all<Order>('orders', `{ buyer_id: { _eq: "${userId}" } }`)
    return { ok: true, data: os }
  }

  async getOrder(id: ID) {
    const o = await byPk<Order>('orders', id)
    return o ? { ok: true, data: o } : { ok: false, error: 'Not found' }
  }

  // ==================== PAYMENTS & PAYOUTS ===================================

  async subscribe(userId: ID, period: 'monthly' | 'yearly', paymentMethod: string) {
    const price = period === 'yearly' ? 150 : 15
    const payments = getPaymentsProvider()
    const res = await payments.createSubscription({ method: paymentMethod as never, amountCedis: price, period, email: '' })
    if (!res.ok) return { ok: false, error: res.error }
    const s = await insertOne('subscriptions', { user_id: userId, status: 'active', period, price_cedis: price, started_at: new Date().toISOString(), next_billing_at: new Date().toISOString(), provider_ref: res.providerRef, created_at: new Date().toISOString() })
    await this.updateProfile(userId, { subscribed: true } as never)
    return { ok: true, data: s as never }
  }

  async cancelSubscription(userId: ID) {
    const ss = await all('subscriptions', `{ user_id: { _eq: "${userId}" }, status: { _eq: "active" } }`)
    for (const s of ss as any[]) {
      await updateOne('subscriptions', s.id, { status: 'cancelled' })
    }
    await this.updateProfile(userId, { subscribed: false } as never)
    return { ok: true, data: { ok: true } }
  }

  async listSubscriptions(userId: ID) {
    const ss = await all('subscriptions', `{ user_id: { _eq: "${userId}" } }`)
    return { ok: true, data: ss as never }
  }

  async listLedger(userId?: ID) {
    const ls = await all<LedgerEntry>('ledger_entries', userId ? `{ user_id: { _eq: "${userId}" } }` : '{}', '{created_at: desc}')
    return { ok: true, data: ls }
  }

  async getBalance(userId: ID) {
    const u = await byPk<any>('users', userId)
    return { ok: true, data: u?.payout_balance ?? 0 }
  }

  async requestPayout(userId: ID, amountCedis: number, momoNumber: string, momoProvider: string) {
    const u = await byPk<any>('users', userId)
    if (!u) return { ok: false, error: 'Not found' }
    if (amountCedis > (u.payout_balance_limit_cedis ?? 0)) return { ok: false, error: `Amount exceeds your payout limit of GH₵${u.payout_balance_limit_cedis}` }
    if (amountCedis > (u.payout_balance ?? 0)) return { ok: false, error: 'Insufficient balance' }
    const p = await insertOne('payouts', { user_id: userId, amount_cedis: amountCedis, momo_number: momoNumber, momo_provider: momoProvider, status: 'pending', created_at: new Date().toISOString() })
    await updateOne('users', userId, { payout_balance: (u.payout_balance ?? 0) - amountCedis })
    return { ok: true, data: p as never }
  }

  async listPayoutRequests(status?: string) {
    const ps = await all<PayoutRequest>('payouts', status ? `{ status: { _eq: "${status}" } }` : '{}', '{created_at: desc}')
    return { ok: true, data: ps }
  }

  async reviewPayoutRequest(requestId: ID, approve: boolean, reviewerId: ID, note?: string) {
    await this.audit(reviewerId, 'payout.review', 'payout', requestId, approve ? 'approved' : 'denied')
    const p = await updateOne<PayoutRequest>('payouts', requestId, { status: approve ? 'approved' : 'denied', reviewed_by: reviewerId, reviewed_at: new Date().toISOString(), note })
    return { ok: true, data: p }
  }

  async computeCreatorScores(period: string, poolCedis: number, actorId: ID) {
    // Runs the same math on the server; the Nhost function computes and
    // writes creator_scores + ledger + balances, then returns them.
    const res = await callFn<{ scores: CreatorScore[] }>('/creator-scoring', { period, poolCedis })
    if (res.error) return { ok: false, error: res.error }
    return { ok: true, data: res.data?.scores ?? [] }
  }

  async listCreatorScores(period?: string) {
    const cs = await all('creator_scores', period ? `{ period: { _eq: "${period}" } }` : '{}', '{score: desc}')
    return { ok: true, data: cs as never }
  }

  async setCreatorScoreWeights(weights: CreatorScoreWeights, actorId: ID) {
    await this.audit(actorId, 'creator.weights.set', undefined, undefined, JSON.stringify(weights))
    const res = await callFn('/creator-settings', { action: 'set-weights', weights })
    return res.error ? { ok: false, error: res.error } : { ok: true, data: weights }
  }

  async getCreatorScoreWeights() {
    const res = await callFn<{ weights: CreatorScoreWeights }>('/creator-settings', { action: 'get-weights' })
    return res.error || !res.data ? { ok: true, data: defaultCreatorScoreWeights() } : { ok: true, data: res.data.weights }
  }

  async updatePayoutLimit(userId: ID, limitCedis: number, actorId: ID) {
    await this.audit(actorId, 'user.payout_limit.set', 'user', userId, String(limitCedis))
    const u = await updateOne<User>('users', userId, { payout_balance_limit_cedis: limitCedis })
    return { ok: true, data: u }
  }

  async getPayoutPoolHealth(): Promise<ApiResult<PayoutPoolHealth>> {
    const res = await callFn<{ health: PayoutPoolHealth }>('/payout-pool-health', {})
    if (res.error) return { ok: false, error: res.error }
    return { ok: true, data: res.data?.health ?? { subscriptionRevenueCedis: 0, totalAllocatedCedis: 0, totalPaidCedis: 0, pendingCedis: 0 } }
  }

  async getAnalytics(): Promise<ApiResult<AnalyticsSummary>> {
    const res = await callFn<{ analytics: AnalyticsSummary }>('/admin-analytics', {})
    if (res.error) return { ok: false, error: res.error }
    return { ok: true, data: res.data?.analytics ?? ({} as AnalyticsSummary) }
  }

  // ==================== VERIFIED ANSWERS (ADMIN) =============================

  async listAnswerVerifications() {
    const vs = await all('answer_verifications', '{}', '{created_at: desc}')
    return { ok: true, data: vs as never }
  }

  // ============================ ADMIN ========================================

  async adminLogin(username: string, password: string): Promise<ApiResult<AdminSession>> {
    const res = await callFn<{ session: AdminSession }>('/admin-auth', { action: 'login', username, password })
    if (res.error || !res.data?.session) return { ok: false, error: 'Invalid credentials' }
    const session = res.data.session
    sessionStorage.setItem('skuul.admin.session', JSON.stringify(session))
    return { ok: true, data: session }
  }

  async adminLogout() {
    sessionStorage.removeItem('skuul.admin.session')
  }

  async listAllUsers() {
    const us = await all<any>('users', '{}')
    return { ok: true, data: us.map(mapUser) }
  }

  async suspendUser(userId: ID, suspend: boolean, actorId: ID) {
    await this.audit(actorId, 'user.suspend', 'user', userId, String(suspend))
    const u = await updateOne<User>('users', userId, { suspended: suspend } as never)
    return { ok: true, data: u }
  }

  async setUserVerification(userId: ID, patch: Partial<User>, actorId: ID) {
    await this.audit(actorId, 'user.verification.set', 'user', userId, JSON.stringify(patch))
    const u = await updateOne<User>('users', userId, camel(patch as Record<string, unknown>))
    return { ok: true, data: u }
  }

  async listReports(status?: string) {
    const rs = await all<ReportItem>('reports', status ? `{ status: { _eq: "${status}" } }` : '{}', '{created_at: desc}')
    return { ok: true, data: rs }
  }

  async reviewReport(reportId: ID, action: 'resolve' | 'dismiss' | 'remove_content', actorId: ID) {
    await this.audit(actorId, 'report.review', 'report', reportId, action)
    if (action === 'remove_content') {
      const r = await byPk<ReportItem>('reports', reportId)
      if (r) await this.moderateContent(r.targetType, r.targetId, true, actorId)
    }
    const status = action === 'dismiss' ? 'dismissed' : 'resolved'
    const r = await updateOne<ReportItem>('reports', reportId, { status })
    return { ok: true, data: r }
  }

  async moderateContent(targetType: string, targetId: ID, remove: boolean, actorId: ID) {
    await this.audit(actorId, 'content.moderate', targetType, targetId, remove ? 'removed' : 'restored')
    const table: Record<string, TableName> = { reel: 'reels', post: 'long_form_posts', marketplace: 'marketplace_items' }
    const t = table[targetType]
    if (t) {
      await updateOne(t, targetId, remove ? { moderation_status: 'removed' } : { moderation_status: 'approved' })
    }
    return { ok: true, data: { ok: true } }
  }

  async reviewTest(testId: ID, approve: boolean, actorId: ID) {
    await this.audit(actorId, 'test.review', 'test', testId, approve ? 'approved' : 'rejected')
    const t = await updateOne('tests', testId, { review_status: approve ? 'approved' : 'rejected', is_public: approve })
    return { ok: true, data: t as never }
  }

  async listAuditLog() {
    const ls = await all<AdminAuditLog>('admin_audit_log', '{}', '{created_at: desc}')
    return { ok: true, data: ls }
  }

  // ============================ TRANSCRIPTS ==================================

  async listTranscripts(videoId?: ID) {
    const ts = await all<Transcript>('transcripts', videoId ? `{ video_id: { _eq: "${videoId}" } }` : '{}')
    return { ok: true, data: ts }
  }

  async requestTranscript(req: TranscriptRequest) {
    const res = await callFn<{ transcript: Transcript }>('/transcript-job', { ...req })
    if (res.error) return { ok: false, error: res.error }
    return { ok: true, data: res.data?.transcript }
  }
}
