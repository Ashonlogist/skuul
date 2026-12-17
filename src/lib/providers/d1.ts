// ---------------------------------------------------------------------------
// D1 DataProvider — Cloudflare D1 backend via Pages Functions API.
//
// Activated by default when no Supabase credentials are configured.
// The frontend calls Pages Functions at /api/... which have access to the
// D1 database binding (env.DB). Passwords are bcrypt-hashed server-side.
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
  TeacherVerificationTier, GuardianConsentStatus, SchoolVerificationTier,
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

const API_BASE = ''

function err<T = never>(error: string): ApiResult<T> {
  return { ok: false, error }
}
function ok<T>(data: T): ApiResult<T> {
  return { ok: true, data }
}

async function apiRequest(method: string, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = {}
  if (body) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${API_BASE}/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
  })
  return res
}

async function apiJson<T>(method: string, path: string, body?: unknown): Promise<ApiResult<T>> {
  const res = await apiRequest(method, path, body)
  let data: any
  try {
    data = await res.json()
  } catch {
    data = { error: `HTTP ${res.status}` }
  }
  if (!res.ok) return err(data?.error ?? `Request failed (${res.status})`)
  return ok(data as T)
}

// ---------------------------------------------------------------------------
// D1 Provider
// ---------------------------------------------------------------------------

export class D1Provider implements DataProvider {
  readonly kind = 'd1' as const

  // ============================= AUTH =======================================

  async registerBasic(input: SignupBasicInput) {
    if (!isEmail(input.email)) return err('A valid email is required')
    if (input.password.length < 8) return err('Password must be at least 8 characters')
    return apiJson<{ userId: ID; emailVerified: boolean }>('POST', '/auth/register', input)
  }

  async resendVerification(userId: ID) {
    return apiJson<{ ok: boolean }>('POST', `/auth/verify-email/resend`, { userId })
  }

  async verifyEmail(userId: ID, code: string) {
    return apiJson<{ ok: boolean }>('POST', '/auth/verify-email', { userId, code })
  }

  async login(email: string, password: string) {
    return apiJson<{ authUserId: ID; user: User }>('POST', '/auth/login', { email, password })
  }

  async logout() {
    await apiRequest('POST', '/auth/logout')
  }

  async requestPasswordReset(email: string) {
    return apiJson<{ ok: boolean }>('POST', '/auth/password-reset/request', { email })
  }

  async resetPassword(email: string, token: string, newPassword: string) {
    return apiJson<{ ok: boolean }>('POST', '/auth/password-reset/confirm', { email, token, newPassword })
  }

  async getSession() {
    return apiJson<Session>('GET', '/auth/session')
  }

  async completeEducationProfile(userId: ID, input: EducationProfileInput) {
    return apiJson<User>('POST', `/users/${userId}/education-profile`, input)
  }

  async submitTeacherVerification(userId: ID, input: TeacherVerificationInput) {
    return apiJson<User>('POST', `/users/${userId}/teacher-verification`, input)
  }

  async submitGuardianConsent(userId: ID, guardianName: string, guardianPhone: string) {
    return apiJson<User>('POST', `/users/${userId}/guardian-consent`, { guardianName, guardianPhone })
  }

  // ============================ PROFILE =====================================

  async getProfile(userId: ID) {
    return apiJson<User>(`GET`, `/users/${userId}`)
  }

  async updateProfile(userId: ID, patch: Partial<User>) {
    return apiJson<User>(`PATCH`, `/users/${userId}`, patch)
  }

  async searchUsers(query: string) {
    return apiJson<User[]>(`GET`, `/users/search?q=${encodeURIComponent(query)}`)
  }

  async listNotifications(userId: ID) {
    return apiJson<AppNotification[]>(`GET`, `/notifications?userId=${userId}`)
  }

  async markNotificationRead(userId: ID, notificationId: ID) {
    return apiJson<{ ok: boolean }>(`POST`, `/notifications/${notificationId}/read`)
  }

  // ============================ SCHOOLS ======================================

  async listSchools() {
    return apiJson<School[]>(`GET`, `/schools`)
  }

  async getSchool(id: ID) {
    return apiJson<School>(`GET`, `/schools/${id}`)
  }

  async createSchool(creatorId: ID, input: Partial<School>) {
    return apiJson<School>(`POST`, `/schools`, { ...input, creatorId })
  }

  async requestSchoolClaim(claimantId: ID, schoolId: ID, evidenceType: string, proofNote: string) {
    return apiJson<SchoolClaim>(`POST`, `/schools/${schoolId}/claim`, { claimantId, evidenceType, proofNote })
  }

  async listSchoolClaims(status?: string) {
    const qs = status ? `?status=${status}` : ''
    return apiJson<SchoolClaim[]>(`GET`, `/schools/claims${qs}`)
  }

  async reviewSchoolClaim(claimId: ID, approve: boolean, reviewerId: ID) {
    return apiJson<SchoolClaim>(`POST`, `/schools/claims/${claimId}/review`, { approve, reviewerId })
  }

  async applyToJoinSchool(userId: ID, schoolId: ID) {
    return apiJson<SchoolJoinApplication>(`POST`, `/schools/${schoolId}/join`, { userId })
  }

  async listJoinApplications(schoolId?: ID, status?: string) {
    const qs = new URLSearchParams()
    if (schoolId) qs.set('schoolId', schoolId)
    if (status) qs.set('status', status)
    return apiJson<SchoolJoinApplication[]>(`GET`, `/schools/join-applications${qs.toString() ? '?' + qs.toString() : ''}`)
  }

  async reviewJoinApplication(applicationId: ID, accept: boolean, reviewerId: ID) {
    return apiJson<SchoolJoinApplication>(`POST`, `/schools/join-applications/${applicationId}/review`, { accept, reviewerId })
  }

  async listMySchoolApplications(userId: ID) {
    return apiJson<SchoolJoinApplication[]>(`GET`, `/schools/my-applications?userId=${userId}`)
  }

  async setSchoolAdmin(schoolId: ID, userId: ID, actorId: ID) {
    return apiJson<School>(`POST`, `/schools/${schoolId}/admin`, { userId, actorId })
  }

  async promoteSchoolTier(schoolId: ID, tier: SchoolVerificationTier, actorId: ID) {
    return apiJson<School>(`POST`, `/schools/${schoolId}/tier`, { tier, actorId })
  }

  async updateSchool(id: ID, patch: Partial<School>, actorId: ID) {
    return apiJson<School>(`PATCH`, `/schools/${id}`, { ...patch, actorId })
  }

  async deleteSchool(id: ID, actorId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/schools/${id}?actorId=${actorId}`)
  }

  // ============================ ACADEMIC =====================================

  async listAcademicYears(schoolId: ID) {
    return apiJson<AcademicYear[]>(`GET`, `/schools/${schoolId}/academic-years`)
  }

  async createAcademicYear(schoolId: ID, actorId: ID, input: { name: string; startDate: string; endDate: string }) {
    return apiJson<AcademicYear>(`POST`, `/schools/${schoolId}/academic-years`, { ...input, actorId })
  }

  async listTerms(schoolId: ID, yearId?: ID) {
    const qs = yearId ? `?yearId=${yearId}` : ''
    return apiJson<TermOrSemester[]>(`GET`, `/schools/${schoolId}/terms${qs}`)
  }

  async createTerm(schoolId: ID, actorId: ID, input: { academicYearId: ID; name: string; kind: 'term' | 'semester'; startDate: string; endDate: string }) {
    return apiJson<TermOrSemester>(`POST`, `/schools/${schoolId}/terms`, { ...input, actorId })
  }

  async listGrades(userId: ID) {
    return apiJson<GradeEntry[]>(`GET`, `/grades?userId=${userId}`)
  }

  async addGrade(actorId: ID, input: Partial<GradeEntry>) {
    return apiJson<GradeEntry>(`POST`, `/grades`, { ...input, actorId })
  }

  async listGpaSummaries(userId: ID) {
    return apiJson<GpaSummary[]>(`GET`, `/gpa-summaries?userId=${userId}`)
  }

  async computeTranscript(userId: ID) {
    return apiJson<TranscriptData>(`GET`, `/transcripts/compute?userId=${userId}`)
  }

  // ============================ CLUBS ========================================

  async listClubs(filters?: { schoolId?: ID }) {
    const qs = filters?.schoolId ? `?schoolId=${filters.schoolId}` : ''
    return apiJson<Club[]>(`GET`, `/clubs${qs}`)
  }

  async getClub(id: ID) {
    return apiJson<Club>(`GET`, `/clubs/${id}`)
  }

  async createClub(userId: ID, input: Partial<Club>) {
    return apiJson<Club>(`POST`, `/clubs`, { ...input, creatorId: userId })
  }

  async deleteClub(userId: ID, clubId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/clubs/${clubId}?userId=${userId}`)
  }

  async joinClub(userId: ID, clubId: ID) {
    return apiJson<ClubMembership>(`POST`, `/clubs/${clubId}/join`, { userId })
  }

  async listClubMembers(clubId: ID) {
    return apiJson<ClubMembership[]>(`GET`, `/clubs/${clubId}/members`)
  }

  async listClubPosts(clubId: ID) {
    return apiJson<ClubPost[]>(`GET`, `/clubs/${clubId}/posts`)
  }

  async postToClub(userId: ID, clubId: ID, body: string) {
    return apiJson<ClubPost>(`POST`, `/clubs/${clubId}/posts`, { userId, body })
  }

  // ============================ COURSES ======================================

  async listCourses(filters?: { level?: EducationLevel; subject?: string; onlyOfficial?: boolean }) {
    const qs = new URLSearchParams()
    if (filters?.level) qs.set('level', filters.level)
    if (filters?.subject) qs.set('subject', filters.subject)
    if (filters?.onlyOfficial) qs.set('onlyOfficial', 'true')
    return apiJson<Course[]>(`GET`, `/courses${qs.toString() ? '?' + qs.toString() : ''}`)
  }

  async getCourse(id: ID) {
    return apiJson<Course>(`GET`, `/courses/${id}`)
  }

  async createCourse(creatorId: ID, input: Partial<Course>) {
    return apiJson<Course>(`POST`, `/courses`, { ...input, creatorId })
  }

  async addLessonToCourse(courseId: ID, actorId: ID, input: Partial<Lesson>) {
    return apiJson<Lesson>(`POST`, `/courses/${courseId}/lessons`, { ...input, actorId })
  }

  async getCourseProgress(userId: ID, courseId: ID) {
    return apiJson<CourseProgress>(`GET`, `/courses/${courseId}/progress?userId=${userId}`)
  }

  async updateLessonProgress(userId: ID, courseId: ID, lessonId: ID, completed: boolean) {
    return apiJson<CourseProgress>(`POST`, `/courses/${courseId}/lessons/${lessonId}/progress`, { userId, completed })
  }

  // ============================ CLASSROOMS ===================================

  async listClassrooms(filters?: { level?: EducationLevel; subject?: string }) {
    const qs = new URLSearchParams()
    if (filters?.level) qs.set('level', filters.level)
    if (filters?.subject) qs.set('subject', filters.subject)
    return apiJson<Classroom[]>(`GET`, `/classrooms${qs.toString() ? '?' + qs.toString() : ''}`)
  }

  async getClassroom(id: ID) {
    return apiJson<Classroom>(`GET`, `/classrooms/${id}`)
  }

  async createClassroom(teacherId: ID, input: Partial<Classroom>) {
    return apiJson<Classroom>(`POST`, `/classrooms`, { ...input, teacherId })
  }

  async enroll(userId: ID, classroomId: ID, paymentMethod?: string) {
    return apiJson<Enrollment>(`POST`, `/classrooms/${classroomId}/enroll`, { userId, paymentMethod })
  }

  async listEnrollments(classroomId: ID) {
    return apiJson<Enrollment[]>(`GET`, `/classrooms/${classroomId}/enrollments`)
  }

  async listMyEnrollments(userId: ID) {
    return apiJson<Enrollment[]>(`GET`, `/enrollments/my?userId=${userId}`)
  }

  async addLessonToClassroom(classroomId: ID, actorId: ID, input: Partial<Lesson>) {
    return apiJson<Lesson>(`POST`, `/classrooms/${classroomId}/lessons`, { ...input, actorId })
  }

  async listClassroomLessons(classroomId: ID) {
    return apiJson<Lesson[]>(`GET`, `/classrooms/${classroomId}/lessons`)
  }

  // ============================ LIVE STREAMING ===============================

  async createLiveSession(teacherId: ID, classroomId: ID, input: { title: string; isPublic: boolean }) {
    return apiJson<LiveSessionView>(`POST`, `/live-sessions`, { ...input, teacherId, classroomId })
  }

  async getLiveSession(id: ID) {
    return apiJson<LiveSessionView>(`GET`, `/live-sessions/${id}`)
  }

  async listLiveSessions(classroomId?: ID) {
    const qs = classroomId ? `?classroomId=${classroomId}` : ''
    return apiJson<LiveSessionView[]>(`GET`, `/live-sessions${qs}`)
  }

  async endLiveSession(id: ID, options: { recordAsLesson: boolean; clipToReel: boolean }) {
    return apiJson<LiveSessionView>(`POST`, `/live-sessions/${id}/end`, options)
  }

  async saveWhiteboardSnapshot(sessionId: ID, dataUrl: string, actorId: ID) {
    return apiJson<{ ok: boolean }>(`POST`, `/live-sessions/${sessionId}/whiteboard`, { dataUrl, actorId })
  }

  async listWhiteboardSnapshots(sessionId: ID) {
    return apiJson<string[]>(`GET`, `/live-sessions/${sessionId}/whiteboard`)
  }

  // ============================ REELS ========================================

  async listReels(options?: FeedOptions & { includeAll?: boolean }) {
    const qs = new URLSearchParams()
    if (options?.limit) qs.set('limit', String(options.limit))
    if (options?.cursor) qs.set('cursor', options.cursor)
    if (options?.includeAll) qs.set('includeAll', 'true')
    return apiJson<Reel[]>(`GET`, `/reels${qs.toString() ? '?' + qs.toString() : ''}`)
  }

  async getReel(id: ID) {
    return apiJson<Reel>(`GET`, `/reels/${id}`)
  }

  async uploadReel(userId: ID, input: Partial<Reel>) {
    return apiJson<Reel>(`POST`, `/reels`, { ...input, userId })
  }

  async deleteReel(userId: ID, reelId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/reels/${reelId}?userId=${userId}`)
  }

  async getFeed(userId: ID, options?: FeedOptions) {
    const qs = new URLSearchParams()
    if (options?.limit) qs.set('limit', String(options.limit))
    if (options?.cursor) qs.set('cursor', options.cursor)
    return apiJson<Reel[]>(`GET`, `/reels/feed?userId=${userId}&${qs.toString()}`)
  }

  async likeReel(userId: ID, reelId: ID) {
    return apiJson<{ ok: boolean }>(`POST`, `/reels/${reelId}/like`, { userId })
  }

  async commentOnReel(userId: ID, reelId: ID, body: string) {
    return apiJson<ReelComment>(`POST`, `/reels/${reelId}/comments`, { userId, body })
  }

  async deleteReelComment(userId: ID, commentId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/reels/comments/${commentId}?userId=${userId}`)
  }

  async listReelComments(reelId: ID) {
    return apiJson<ReelComment[]>(`GET`, `/reels/${reelId}/comments`)
  }

  async logEngagement(event: Omit<EngagementEvent, 'id' | 'createdAt'>) {
    return apiJson<{ ok: boolean }>(`POST`, `/engagement`, event)
  }

  async listMyReels(userId: ID) {
    return apiJson<Reel[]>(`GET`, `/reels/my?userId=${userId}`)
  }

  async reportContent(reporterId: ID, targetType: string, targetId: ID, reason: string) {
    return apiJson<ReportItem>(`POST`, `/reports`, { reporterId, targetType, targetId, reason })
  }

  // ============================ FOLLOWS ======================================

  async follow(followerId: ID, followingId: ID, kind: 'creator' | 'long_form' | 'school') {
    return apiJson<Follow>(`POST`, `/follows`, { followerId, followingId, kind })
  }

  async unfollow(followerId: ID, followingId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/follows?followerId=${followerId}&followingId=${followingId}`)
  }

  async isFollowing(followerId: ID, followingId: ID) {
    return apiJson<boolean>(`GET`, `/follows/check?followerId=${followerId}&followingId=${followingId}`)
  }

  async listFollowing(userId: ID) {
    return apiJson<Follow[]>(`GET`, `/follows?userId=${userId}`)
  }

  // ============================ Q&A ==========================================

  async listQuestions(filters?: { subject?: string; status?: string }) {
    const qs = new URLSearchParams()
    if (filters?.subject) qs.set('subject', filters.subject)
    if (filters?.status) qs.set('status', filters.status)
    return apiJson<QaQuestion[]>(`GET`, `/questions${qs.toString() ? '?' + qs.toString() : ''}`)
  }

  async getQuestion(id: ID) {
    return apiJson<QaQuestion>(`GET`, `/questions/${id}`)
  }

  async askQuestion(userId: ID, input: Partial<QaQuestion>) {
    return apiJson<QaQuestion>(`POST`, `/questions`, { ...input, userId })
  }

  async deleteQuestion(userId: ID, questionId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/questions/${questionId}?userId=${userId}`)
  }

  async listAnswers(questionId: ID) {
    return apiJson<QaAnswer[]>(`GET`, `/questions/${questionId}/answers`)
  }

  async answerQuestion(userId: ID, questionId: ID, bodyMarkdown: string) {
    return apiJson<QaAnswer>(`POST`, `/questions/${questionId}/answers`, { userId, bodyMarkdown })
  }

  async upvoteAnswer(userId: ID, answerId: ID) {
    return apiJson<QaAnswer>(`POST`, `/answers/${answerId}/upvote`, { userId })
  }

  async listMyQuestions(userId: ID) {
    return apiJson<QaQuestion[]>(`GET`, `/questions/my?userId=${userId}`)
  }

  // ============================ LONG-FORM POSTS ==============================

  async listPosts(filters?: { authorId?: ID; includeDrafts?: boolean }) {
    const qs = new URLSearchParams()
    if (filters?.authorId) qs.set('authorId', filters.authorId)
    if (filters?.includeDrafts) qs.set('includeDrafts', 'true')
    return apiJson<LongFormPost[]>(`GET`, `/posts${qs.toString() ? '?' + qs.toString() : ''}`)
  }

  async getPost(id: ID) {
    return apiJson<LongFormPost>(`GET`, `/posts/${id}`)
  }

  async createPost(userId: ID, input: Partial<LongFormPost>) {
    return apiJson<LongFormPost>(`POST`, `/posts`, { ...input, userId })
  }

  async updatePost(postId: ID, patch: Partial<LongFormPost>) {
    return apiJson<LongFormPost>(`PATCH`, `/posts/${postId}`, patch)
  }

  async deletePost(userId: ID, postId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/posts/${postId}?userId=${userId}`)
  }

  async subscribeToAuthor(subscriberId: ID, authorId: ID) {
    return apiJson<PostSubscription>(`POST`, `/posts/subscribe`, { subscriberId, authorId })
  }

  async unsubscribeFromAuthor(subscriberId: ID, authorId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/posts/subscribe?subscriberId=${subscriberId}&authorId=${authorId}`)
  }

  async listSubscribers(authorId: ID) {
    return apiJson<PostSubscription[]>(`GET`, `/posts/subscribers?authorId=${authorId}`)
  }

  async isSubscribed(subscriberId: ID, authorId: ID) {
    return apiJson<boolean>(`GET`, `/posts/subscribed?subscriberId=${subscriberId}&authorId=${authorId}`)
  }

  // ============================ RESEARCH =====================================

  async listProjects(userId: ID) {
    return apiJson<ResearchProject[]>(`GET`, `/research/projects?userId=${userId}`)
  }

  async getProject(id: ID) {
    return apiJson<ResearchProject>(`GET`, `/research/projects/${id}`)
  }

  async createProject(userId: ID, input: Partial<ResearchProject>) {
    return apiJson<ResearchProject>(`POST`, `/research/projects`, { ...input, userId })
  }

  async updateProject(id: ID, patch: Partial<ResearchProject>) {
    return apiJson<ResearchProject>(`PATCH`, `/research/projects/${id}`, patch)
  }

  async deleteProject(userId: ID, projectId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/research/projects/${projectId}?userId=${userId}`)
  }

  async addSource(projectId: ID, input: Partial<ResearchSource>) {
    return apiJson<ResearchSource>(`POST`, `/research/projects/${projectId}/sources`, input)
  }

  async removeSource(projectId: ID, sourceId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/research/sources/${sourceId}`)
  }

  async listSources(projectId: ID) {
    return apiJson<ResearchSource[]>(`GET`, `/research/projects/${projectId}/sources`)
  }

  async addOutlineItem(projectId: ID, input: Partial<ResearchOutlineItem>) {
    return apiJson<ResearchOutlineItem>(`POST`, `/research/projects/${projectId}/outline`, input)
  }

  async listOutline(projectId: ID) {
    return apiJson<ResearchOutlineItem[]>(`GET`, `/research/projects/${projectId}/outline`)
  }

  async listArchive(filters?: { level?: EducationLevel; kind?: string }) {
    const qs = new URLSearchParams()
    if (filters?.level) qs.set('level', filters.level)
    if (filters?.kind) qs.set('kind', filters.kind)
    return apiJson<ProjectArchiveEntry[]>(`GET`, `/research/archive${qs.toString() ? '?' + qs.toString() : ''}`)
  }

  async getArchiveEntry(id: ID) {
    return apiJson<ProjectArchiveEntry>(`GET`, `/research/archive/${id}`)
  }

  async submitToArchive(userId: ID, input: Partial<ProjectArchiveEntry>) {
    return apiJson<ProjectArchiveEntry>(`POST`, `/research/archive`, { ...input, userId })
  }

  // ============================ TESTS ========================================

  async listTests(filters?: { examType?: string; subject?: string; level?: EducationLevel; includeClassroom?: boolean }) {
    const qs = new URLSearchParams()
    if (filters?.examType) qs.set('examType', filters.examType)
    if (filters?.subject) qs.set('subject', filters.subject)
    if (filters?.level) qs.set('level', filters.level)
    if (filters?.includeClassroom) qs.set('includeClassroom', 'true')
    return apiJson<Test[]>(`GET`, `/tests${qs.toString() ? '?' + qs.toString() : ''}`)
  }

  async getTest(id: ID) {
    return apiJson<Test>(`GET`, `/tests/${id}`)
  }

  async createTest(creatorId: ID, input: Partial<Test>) {
    return apiJson<Test>(`POST`, `/tests`, { ...input, creatorId })
  }

  async addQuestion(testId: ID, input: Partial<TestQuestion>) {
    return apiJson<TestQuestion>(`POST`, `/tests/${testId}/questions`, input)
  }

  async listTestQuestions(testId: ID) {
    return apiJson<TestQuestion[]>(`GET`, `/tests/${testId}/questions`)
  }

  async startAttempt(userId: ID, testId: ID) {
    return apiJson<TestAttempt>(`POST`, `/tests/${testId}/attempts`, { userId })
  }

  async submitAttempt(attemptId: ID, answers: Record<string, string>) {
    return apiJson<TestAttempt>(`POST`, `/test-attempts/${attemptId}/submit`, answers)
  }

  async listAttempts(userId: ID, testId?: ID) {
    const qs = testId ? `?testId=${testId}` : ''
    return apiJson<TestAttempt[]>(`GET`, `/test-attempts/my?userId=${userId}${qs}`)
  }

  async getAttempt(id: ID) {
    return apiJson<TestAttempt>(`GET`, `/test-attempts/${id}`)
  }

  async verifyAnswer(verifierId: ID, targetType: 'qa_answer' | 'test_question', targetId: ID, verified: boolean, note?: string) {
    return apiJson<AnswerVerification>(`POST`, `/answers/verify`, { verifierId, targetType, targetId, verified, note })
  }

  // ============================ COMPETITIONS =================================

  async listCompetitions() {
    return apiJson<Competition[]>(`GET`, `/competitions`)
  }

  async getCompetition(id: ID) {
    return apiJson<Competition>(`GET`, `/competitions/${id}`)
  }

  async createCompetition(creatorId: ID, input: Partial<Competition>) {
    return apiJson<Competition>(`POST`, `/competitions`, { ...input, creatorId })
  }

  async updateCompetition(id: ID, patch: Partial<Competition>, actorId: ID) {
    return apiJson<Competition>(`PATCH`, `/competitions/${id}`, { ...patch, actorId })
  }

  async deleteCompetition(id: ID, actorId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/competitions/${id}?actorId=${actorId}`)
  }

  async submitCompetitionEntry(userId: ID, competitionId: ID, schoolId: ID, answers: Record<string, string>) {
    return apiJson<CompetitionEntry>(`POST`, `/competitions/${competitionId}/entries`, { userId, schoolId, answers })
  }

  async listLeaderboards(scope: 'school' | 'individual', metric?: string) {
    const qs = metric ? `?metric=${metric}` : ''
    return apiJson<LeaderboardRow[]>(`GET`, `/leaderboards/${scope}${qs}`)
  }

  // ============================ NEWS & EVENTS ================================

  async listNews() {
    return apiJson<NewsPost[]>(`GET`, `/news`)
  }

  async getNews(id: ID) {
    return apiJson<NewsPost>(`GET`, `/news/${id}`)
  }

  async createNews(creatorId: ID, input: Partial<NewsPost>) {
    return apiJson<NewsPost>(`POST`, `/news`, { ...input, creatorId })
  }

  async updateNews(id: ID, patch: Partial<NewsPost>, actorId: ID) {
    return apiJson<NewsPost>(`PATCH`, `/news/${id}`, { ...patch, actorId })
  }

  async deleteNews(id: ID, actorId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/news/${id}?actorId=${actorId}`)
  }

  async listEvents(filters?: { kind?: string; schoolId?: ID }) {
    const qs = new URLSearchParams()
    if (filters?.kind) qs.set('kind', filters.kind)
    if (filters?.schoolId) qs.set('schoolId', filters.schoolId)
    return apiJson<EventItem[]>(`GET`, `/events${qs.toString() ? '?' + qs.toString() : ''}`)
  }

  async getEvent(id: ID) {
    return apiJson<EventItem>(`GET`, `/events/${id}`)
  }

  async createEvent(creatorId: ID, input: Partial<EventItem>) {
    return apiJson<EventItem>(`POST`, `/events`, { ...input, creatorId })
  }

  async updateEvent(id: ID, patch: Partial<EventItem>, actorId: ID) {
    return apiJson<EventItem>(`PATCH`, `/events/${id}`, { ...patch, actorId })
  }

  async deleteEvent(id: ID, actorId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/events/${id}?actorId=${actorId}`)
  }

  // ============================ MARKETPLACE ==================================

  async listMarketplace(filters?: { kind?: 'textbook' | 'merch'; schoolId?: ID; includeAll?: boolean }) {
    const qs = new URLSearchParams()
    if (filters?.kind) qs.set('kind', filters.kind)
    if (filters?.schoolId) qs.set('schoolId', filters.schoolId)
    if (filters?.includeAll) qs.set('includeAll', 'true')
    return apiJson<MarketplaceItem[]>(`GET`, `/marketplace${qs.toString() ? '?' + qs.toString() : ''}`)
  }

  async getItem(id: ID) {
    return apiJson<MarketplaceItem>(`GET`, `/marketplace/${id}`)
  }

  async createItem(sellerId: ID, input: Partial<MarketplaceItem>) {
    return apiJson<MarketplaceItem>(`POST`, `/marketplace`, { ...input, sellerId })
  }

  async purchase(userId: ID, itemId: ID, paymentMethod: string) {
    return apiJson<Order>(`POST`, `/marketplace/${itemId}/purchase`, { userId, paymentMethod })
  }

  async listMyLibrary(userId: ID) {
    return apiJson<LibraryItem[]>(`GET`, `/library?userId=${userId}`)
  }

  async listOrders(userId: ID) {
    return apiJson<Order[]>(`GET`, `/orders?userId=${userId}`)
  }

  async getOrder(id: ID) {
    return apiJson<Order>(`GET`, `/orders/${id}`)
  }

  // ============================ PAYMENTS =====================================

  async subscribe(userId: ID, period: 'monthly' | 'yearly', paymentMethod: string) {
    return apiJson<Subscription>(`POST`, `/subscriptions`, { userId, period, paymentMethod })
  }

  async cancelSubscription(userId: ID) {
    return apiJson<{ ok: boolean }>(`POST`, `/subscriptions/${userId}/cancel`)
  }

  async listSubscriptions(userId: ID) {
    return apiJson<Subscription[]>(`GET`, `/subscriptions?userId=${userId}`)
  }

  async listLedger(userId?: ID) {
    const qs = userId ? `?userId=${userId}` : ''
    return apiJson<LedgerEntry[]>(`GET`, `/ledger${qs}`)
  }

  async getBalance(userId: ID) {
    return apiJson<number>(`GET`, `/balance?userId=${userId}`)
  }

  async requestPayout(userId: ID, amountCedis: number, momoNumber: string, momoProvider: string) {
    return apiJson<PayoutRequest>(`POST`, `/payouts`, { userId, amountCedis, momoNumber, momoProvider })
  }

  async listPayoutRequests(status?: string) {
    const qs = status ? `?status=${status}` : ''
    return apiJson<PayoutRequest[]>(`GET`, `/payouts${qs}`)
  }

  async reviewPayoutRequest(requestId: ID, approve: boolean, reviewerId: ID, note?: string) {
    return apiJson<PayoutRequest>(`POST`, `/payouts/${requestId}/review`, { approve, reviewerId, note })
  }

  async computeCreatorScores(period: string, poolCedis: number, actorId: ID) {
    return apiJson<CreatorScore[]>(`POST`, `/creator-scores/compute`, { period, poolCedis, actorId })
  }

  async listCreatorScores(period?: string) {
    const qs = period ? `?period=${period}` : ''
    return apiJson<CreatorScore[]>(`GET`, `/creator-scores${qs}`)
  }

  async setCreatorScoreWeights(weights: CreatorScoreWeights, actorId: ID) {
    return apiJson<CreatorScoreWeights>(`POST`, `/creator-scores/weights`, { ...weights, actorId })
  }

  async getCreatorScoreWeights() {
    return apiJson<CreatorScoreWeights>(`GET`, `/creator-scores/weights`)
  }

  async updatePayoutLimit(userId: ID, limitCedis: number, actorId: ID) {
    return apiJson<User>(`POST`, `/users/${userId}/payout-limit`, { limitCedis, actorId })
  }

  async getPayoutPoolHealth() {
    return apiJson<PayoutPoolHealth>(`GET`, `/payouts/pool-health`)
  }

  async getAnalytics() {
    return apiJson<AnalyticsSummary>(`GET`, `/analytics`)
  }

  // ============================ VERIFIED ANSWERS =============================

  async listAnswerVerifications() {
    return apiJson<AnswerVerification[]>(`GET`, `/answers/verifications`)
  }

  // ============================ ADMIN ========================================

  async adminLogin(username: string, password: string) {
    const res = await apiJson<{ session: AdminSession }>('POST', '/admin/login', { username, password })
    if (!res.ok || !res.data) return err(res.error ?? 'Admin login failed')
    return ok(res.data.session)
  }

  async adminLogout() {
    await apiRequest('POST', '/admin/logout')
  }

  async listAllUsers() {
    return apiJson<User[]>(`GET`, `/admin/users`)
  }

  async suspendUser(userId: ID, suspend: boolean, actorId: ID) {
    return apiJson<User>(`POST`, `/admin/users/${userId}/suspend`, { suspend, actorId })
  }

  async setUserVerification(userId: ID, patch: Partial<User>, actorId: ID) {
    return apiJson<User>(`POST`, `/admin/users/${userId}/verification`, { ...patch, actorId })
  }

  async deleteUser(userId: ID, actorId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/admin/users/${userId}?actorId=${actorId}`)
  }

  async setUserRole(userId: ID, role: string, actorId: ID) {
    return apiJson<User>(`POST`, `/admin/users/${userId}/role`, { role, actorId })
  }

  async listReports(status?: string) {
    const qs = status ? `?status=${status}` : ''
    return apiJson<ReportItem[]>(`GET`, `/admin/reports${qs}`)
  }

  async reviewReport(reportId: ID, action: 'resolve' | 'dismiss' | 'remove_content', actorId: ID) {
    return apiJson<ReportItem>(`POST`, `/admin/reports/${reportId}/review`, { action, actorId })
  }

  async moderateContent(targetType: string, targetId: ID, remove: boolean, actorId: ID) {
    return apiJson<{ ok: boolean }>(`POST`, `/admin/moderate`, { targetType, targetId, remove, actorId })
  }

  async reviewTest(testId: ID, approve: boolean, actorId: ID) {
    return apiJson<Test>(`POST`, `/admin/tests/${testId}/review`, { approve, actorId })
  }

  async listAuditLog() {
    return apiJson<AdminAuditLog[]>(`GET`, `/admin/audit-log`)
  }

  async listAllTests() {
    return apiJson<Test[]>(`GET`, `/admin/tests`)
  }

  async listAllClubs() {
    return apiJson<Club[]>(`GET`, `/admin/clubs`)
  }

  async deleteClubAdmin(clubId: ID, actorId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/admin/clubs/${clubId}?actorId=${actorId}`)
  }

  async deleteQuestionAdmin(questionId: ID, actorId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/admin/questions/${questionId}?actorId=${actorId}`)
  }

  async deletePostAdmin(postId: ID, actorId: ID) {
    return apiJson<{ ok: boolean }>(`DELETE`, `/admin/posts/${postId}?actorId=${actorId}`)
  }

  async moderateContentAdmin(targetType: string, targetId: ID, remove: boolean, actorId: ID) {
    return apiJson<{ ok: boolean }>(`POST`, `/admin/moderate`, { targetType, targetId, remove, actorId })
  }

  // ============================ TRANSCRIPTS ==================================

  async listTranscripts(videoId?: ID) {
    const qs = videoId ? `?videoId=${videoId}` : ''
    return apiJson<Transcript[]>(`GET`, `/transcripts${qs}`)
  }

  async requestTranscript(req: TranscriptRequest) {
    return apiJson<Transcript>(`POST`, `/transcripts`, req)
  }
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function createD1Provider(): DataProvider {
  return new D1Provider()
}

export function providerKind(): 'local' | 'supabase' | 'd1' {
  return 'd1'
}
