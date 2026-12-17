import type {
  User,
  School,
  SchoolClaim,
  SchoolJoinApplication,
  Club,
  ClubMembership,
  ClubPost,
  Classroom,
  Enrollment,
  Lesson,
  Course,
  CourseProgress,
  AcademicYear,
  TermOrSemester,
  GradeEntry,
  GpaSummary,
  QaQuestion,
  QaAnswer,
  Reel,
  ReelComment,
  Follow,
  EngagementEvent,
  LongFormPost,
  PostSubscription,
  ResearchProject,
  ResearchSource,
  ResearchOutlineItem,
  ProjectArchiveEntry,
  Test,
  TestQuestion,
  TestAttempt,
  AnswerVerification,
  Competition,
  CompetitionEntry,
  LeaderboardRow,
  NewsPost,
  EventItem,
  MarketplaceItem,
  Order,
  LibraryItem,
  Subscription,
  LedgerEntry,
  CreatorScore,
  PayoutRequest,
  TeacherVerification,
  GuardianConsent,
  DocumentUpload,
  AdminAuditLog,
  ReportItem,
  AppNotification,
  ID,
  EducationLevel,
  TeacherVerificationTier,
  GuardianConsentStatus,
  SchoolVerificationTier,
} from '../types'

export type AuthMethod = 'password' | 'otp'

export interface SignupBasicInput {
  email: string
  password: string
  displayName: string
  phone?: string
}

export interface EducationProfileInput {
  educationLevel: EducationLevel
  schoolId?: ID
  schoolName?: string
  program?: string
  dob?: string
  guardian?: { name: string; phone: string; email?: string }
}

export interface TeacherVerificationInput {
  statement: string
  schoolId?: ID
  schoolName?: string
  uploadUniversityId?: boolean
}

export interface ApiResult<T> {
  ok: boolean
  data?: T
  error?: string
}

export interface CreatorScoreWeights {
  views: number
  watchMinutes: number
  likes: number
  shares: number
  enrollments: number
  completionRate: number
}

export interface PayoutPoolHealth {
  subscriptionRevenueCedis: number
  totalAllocatedCedis: number
  totalPaidCedis: number
  pendingCedis: number
}

export interface AnalyticsSummary {
  activeSkuuldents: number
  totalSkuuldents: number
  signupsByDay: { date: string; count: number }[]
  revenueCedis: number
  subscriptionRevenueCedis: number
  takeRateCedis: number
  topSchools: { schoolId: ID; schoolName: string; score: number }[]
  topCreators: { userId: ID; displayName: string; score: number }[]
  payoutPool: PayoutPoolHealth
  contentModerationQueue: number
}

export interface TranscriptSegment {
  startSec: number
  endSec: number
  text: string
}

export interface Transcript {
  id: ID
  videoId: ID
  videoKind: 'lesson' | 'live' | 'reel'
  language: string
  segments: TranscriptSegment[]
  status: 'pending' | 'ready' | 'failed'
  createdAt: string
}

export interface TranscriptRequest {
  videoId: ID
  videoKind: 'lesson' | 'live' | 'reel'
}

export interface FeedOptions {
  limit?: number
  cursor?: ID
}

export interface Session {
  authUserId: ID
  user: User
  adminSession?: AdminSession
}

export interface AdminSession {
  username: string
  adminUserId: ID
  loggedInAt: string
}

// ---------------------------------------------------------------------------
// The single backend surface the entire app talks to.
// Local provider = in-browser simulation (default, runs without Supabase).
// Supabase provider = real backend via Supabase Auth + PostgREST + Edge Functions.
// ---------------------------------------------------------------------------
export interface DataProvider {
  readonly kind: 'local' | 'supabase' | 'd1'

  // ---- Auth & registration ----
  registerBasic(input: SignupBasicInput): Promise<ApiResult<{ userId: ID; emailVerified: boolean }>>
  resendVerification(userId: ID): Promise<ApiResult<{ ok: boolean }>>
  verifyEmail(userId: ID, code: string): Promise<ApiResult<{ ok: boolean }>>
  login(email: string, password: string): Promise<ApiResult<Session>>
  logout(): Promise<void>
  requestPasswordReset(email: string): Promise<ApiResult<{ ok: boolean }>>
  resetPassword(email: string, token: string, newPassword: string): Promise<ApiResult<{ ok: boolean }>>
  getSession(): Promise<ApiResult<Session>>
  completeEducationProfile(userId: ID, input: EducationProfileInput): Promise<ApiResult<User>>
  submitTeacherVerification(userId: ID, input: TeacherVerificationInput): Promise<ApiResult<User>>
  submitGuardianConsent(userId: ID, guardianName: string, guardianPhone: string): Promise<ApiResult<User>>

  // ---- Profile ----
  getProfile(userId: ID): Promise<ApiResult<User>>
  updateProfile(userId: ID, patch: Partial<User>): Promise<ApiResult<User>>
  searchUsers(query: string): Promise<ApiResult<User[]>>
  listNotifications(userId: ID): Promise<ApiResult<AppNotification[]>>
  markNotificationRead(userId: ID, notificationId: ID): Promise<ApiResult<{ ok: boolean }>>

  // ---- Schools ----
  listSchools(): Promise<ApiResult<School[]>>
  getSchool(id: ID): Promise<ApiResult<School>>
  createSchool(creatorId: ID, input: Partial<School>): Promise<ApiResult<School>>
  requestSchoolClaim(claimantId: ID, schoolId: ID, evidenceType: string, proofNote: string): Promise<ApiResult<SchoolClaim>>
  listSchoolClaims(status?: string): Promise<ApiResult<SchoolClaim[]>>
  reviewSchoolClaim(claimId: ID, approve: boolean, reviewerId: ID): Promise<ApiResult<SchoolClaim>>
  applyToJoinSchool(userId: ID, schoolId: ID): Promise<ApiResult<SchoolJoinApplication>>
  listJoinApplications(schoolId?: ID, status?: string): Promise<ApiResult<SchoolJoinApplication[]>>
  reviewJoinApplication(applicationId: ID, accept: boolean, reviewerId: ID): Promise<ApiResult<SchoolJoinApplication>>
  listMySchoolApplications(userId: ID): Promise<ApiResult<SchoolJoinApplication[]>>
  setSchoolAdmin(schoolId: ID, userId: ID, actorId: ID): Promise<ApiResult<School>>
  promoteSchoolTier(schoolId: ID, tier: SchoolVerificationTier, actorId: ID): Promise<ApiResult<School>>

  // ---- Academic calendar (school-admin owned) ----
  listAcademicYears(schoolId: ID): Promise<ApiResult<AcademicYear[]>>
  createAcademicYear(schoolId: ID, actorId: ID, input: { name: string; startDate: string; endDate: string }): Promise<ApiResult<AcademicYear>>
  listTerms(schoolId: ID, yearId?: ID): Promise<ApiResult<TermOrSemester[]>>
  createTerm(schoolId: ID, actorId: ID, input: { academicYearId: ID; name: string; kind: 'term' | 'semester'; startDate: string; endDate: string }): Promise<ApiResult<TermOrSemester>>
  listGrades(userId: ID): Promise<ApiResult<GradeEntry[]>>
  addGrade(actorId: ID, input: Partial<GradeEntry>): Promise<ApiResult<GradeEntry>>
  listGpaSummaries(userId: ID): Promise<ApiResult<GpaSummary[]>>
  computeTranscript(userId: ID): Promise<ApiResult<TranscriptData>>

  // ---- Clubs ----
  listClubs(filters?: { schoolId?: ID }): Promise<ApiResult<Club[]>>
  getClub(id: ID): Promise<ApiResult<Club>>
  createClub(userId: ID, input: Partial<Club>): Promise<ApiResult<Club>>
  deleteClub(userId: ID, clubId: ID): Promise<ApiResult<{ ok: boolean }>>
  joinClub(userId: ID, clubId: ID): Promise<ApiResult<ClubMembership>>
  listClubMembers(clubId: ID): Promise<ApiResult<ClubMembership[]>>
  listClubPosts(clubId: ID): Promise<ApiResult<ClubPost[]>>
  postToClub(userId: ID, clubId: ID, body: string): Promise<ApiResult<ClubPost>>

  // ---- Courses ----
  listCourses(filters?: { level?: EducationLevel; subject?: string; onlyOfficial?: boolean }): Promise<ApiResult<Course[]>>
  getCourse(id: ID): Promise<ApiResult<Course>>
  createCourse(creatorId: ID, input: Partial<Course>): Promise<ApiResult<Course>>
  addLessonToCourse(courseId: ID, actorId: ID, input: Partial<Lesson>): Promise<ApiResult<Lesson>>
  getCourseProgress(userId: ID, courseId: ID): Promise<ApiResult<CourseProgress>>
  updateLessonProgress(userId: ID, courseId: ID, lessonId: ID, completed: boolean): Promise<ApiResult<CourseProgress>>

  // ---- Classrooms ----
  listClassrooms(filters?: { level?: EducationLevel; subject?: string }): Promise<ApiResult<Classroom[]>>
  getClassroom(id: ID): Promise<ApiResult<Classroom>>
  createClassroom(teacherId: ID, input: Partial<Classroom>): Promise<ApiResult<Classroom>>
  enroll(userId: ID, classroomId: ID, paymentMethod?: string): Promise<ApiResult<Enrollment>>
  listEnrollments(classroomId: ID): Promise<ApiResult<Enrollment[]>>
  listMyEnrollments(userId: ID): Promise<ApiResult<Enrollment[]>>
  addLessonToClassroom(classroomId: ID, actorId: ID, input: Partial<Lesson>): Promise<ApiResult<Lesson>>
  listClassroomLessons(classroomId: ID): Promise<ApiResult<Lesson[]>>

  // ---- Live streaming & whiteboard ----
  createLiveSession(teacherId: ID, classroomId: ID, input: { title: string; isPublic: boolean }): Promise<ApiResult<LiveSessionView>>
  getLiveSession(id: ID): Promise<ApiResult<LiveSessionView>>
  listLiveSessions(classroomId?: ID): Promise<ApiResult<LiveSessionView[]>>
  endLiveSession(id: ID, options: { recordAsLesson: boolean; clipToReel: boolean }): Promise<ApiResult<LiveSessionView>>
  saveWhiteboardSnapshot(sessionId: ID, dataUrl: string, actorId: ID): Promise<ApiResult<{ ok: boolean }>>
  listWhiteboardSnapshots(sessionId: ID): Promise<ApiResult<string[]>>

  // ---- Reels & engagement ----
  listReels(options?: FeedOptions & { includeAll?: boolean }): Promise<ApiResult<Reel[]>>
  getReel(id: ID): Promise<ApiResult<Reel>>
  uploadReel(userId: ID, input: Partial<Reel>): Promise<ApiResult<Reel>>
  deleteReel(userId: ID, reelId: ID): Promise<ApiResult<{ ok: boolean }>>
  getFeed(userId: ID, options?: FeedOptions): Promise<ApiResult<Reel[]>>
  likeReel(userId: ID, reelId: ID): Promise<ApiResult<{ ok: boolean }>>
  commentOnReel(userId: ID, reelId: ID, body: string): Promise<ApiResult<ReelComment>>
  deleteReelComment(userId: ID, commentId: ID): Promise<ApiResult<{ ok: boolean }>>
  listReelComments(reelId: ID): Promise<ApiResult<ReelComment[]>>
  logEngagement(event: Omit<EngagementEvent, 'id' | 'createdAt'>): Promise<ApiResult<{ ok: boolean }>>
  listMyReels(userId: ID): Promise<ApiResult<Reel[]>>
  reportContent(reporterId: ID, targetType: string, targetId: ID, reason: string): Promise<ApiResult<ReportItem>>

  // ---- Follows ----
  follow(followerId: ID, followingId: ID, kind: 'creator' | 'long_form' | 'school'): Promise<ApiResult<Follow>>
  unfollow(followerId: ID, followingId: ID): Promise<ApiResult<{ ok: boolean }>>
  isFollowing(followerId: ID, followingId: ID): Promise<ApiResult<boolean>>
  listFollowing(userId: ID): Promise<ApiResult<Follow[]>>

  // ---- Homework Q&A ----
  listQuestions(filters?: { subject?: string; status?: string }): Promise<ApiResult<QaQuestion[]>>
  getQuestion(id: ID): Promise<ApiResult<QaQuestion>>
  askQuestion(userId: ID, input: Partial<QaQuestion>): Promise<ApiResult<QaQuestion>>
  deleteQuestion(userId: ID, questionId: ID): Promise<ApiResult<{ ok: boolean }>>
  listAnswers(questionId: ID): Promise<ApiResult<QaAnswer[]>>
  answerQuestion(userId: ID, questionId: ID, bodyMarkdown: string): Promise<ApiResult<QaAnswer>>
  upvoteAnswer(userId: ID, answerId: ID): Promise<ApiResult<QaAnswer>>
  listMyQuestions(userId: ID): Promise<ApiResult<QaQuestion[]>>

  // ---- Long-form posts ----
  listPosts(filters?: { authorId?: ID; includeDrafts?: boolean }): Promise<ApiResult<LongFormPost[]>>
  getPost(id: ID): Promise<ApiResult<LongFormPost>>
  createPost(userId: ID, input: Partial<LongFormPost>): Promise<ApiResult<LongFormPost>>
  updatePost(postId: ID, patch: Partial<LongFormPost>): Promise<ApiResult<LongFormPost>>
  deletePost(userId: ID, postId: ID): Promise<ApiResult<{ ok: boolean }>>
  subscribeToAuthor(subscriberId: ID, authorId: ID): Promise<ApiResult<PostSubscription>>
  unsubscribeFromAuthor(subscriberId: ID, authorId: ID): Promise<ApiResult<{ ok: boolean }>>
  listSubscribers(authorId: ID): Promise<ApiResult<PostSubscription[]>>
  isSubscribed(subscriberId: ID, authorId: ID): Promise<ApiResult<boolean>>

  // ---- Research ----
  listProjects(userId: ID): Promise<ApiResult<ResearchProject[]>>
  getProject(id: ID): Promise<ApiResult<ResearchProject>>
  createProject(userId: ID, input: Partial<ResearchProject>): Promise<ApiResult<ResearchProject>>
  updateProject(id: ID, patch: Partial<ResearchProject>): Promise<ApiResult<ResearchProject>>
  deleteProject(userId: ID, projectId: ID): Promise<ApiResult<{ ok: boolean }>>
  addSource(projectId: ID, input: Partial<ResearchSource>): Promise<ApiResult<ResearchSource>>
  removeSource(projectId: ID, sourceId: ID): Promise<ApiResult<{ ok: boolean }>>
  listSources(projectId: ID): Promise<ApiResult<ResearchSource[]>>
  addOutlineItem(projectId: ID, input: Partial<ResearchOutlineItem>): Promise<ApiResult<ResearchOutlineItem>>
  listOutline(projectId: ID): Promise<ApiResult<ResearchOutlineItem[]>>
  listArchive(filters?: { level?: EducationLevel; kind?: string }): Promise<ApiResult<ProjectArchiveEntry[]>>
  getArchiveEntry(id: ID): Promise<ApiResult<ProjectArchiveEntry>>
  submitToArchive(userId: ID, input: Partial<ProjectArchiveEntry>): Promise<ApiResult<ProjectArchiveEntry>>

  // ---- Tests & past questions ----
  listTests(filters?: { examType?: string; subject?: string; level?: EducationLevel; includeClassroom?: boolean }): Promise<ApiResult<Test[]>>
  getTest(id: ID): Promise<ApiResult<Test>>
  createTest(creatorId: ID, input: Partial<Test>): Promise<ApiResult<Test>>
  addQuestion(testId: ID, input: Partial<TestQuestion>): Promise<ApiResult<TestQuestion>>
  listTestQuestions(testId: ID): Promise<ApiResult<TestQuestion[]>>
  startAttempt(userId: ID, testId: ID): Promise<ApiResult<TestAttempt>>
  submitAttempt(attemptId: ID, answers: Record<string, string>): Promise<ApiResult<TestAttempt>>
  listAttempts(userId: ID, testId?: ID): Promise<ApiResult<TestAttempt[]>>
  getAttempt(id: ID): Promise<ApiResult<TestAttempt>>
  verifyAnswer(verifierId: ID, targetType: 'qa_answer' | 'test_question', targetId: ID, verified: boolean, note?: string): Promise<ApiResult<AnswerVerification>>

  // ---- Competitions & leaderboards ----
  listCompetitions(): Promise<ApiResult<Competition[]>>
  getCompetition(id: ID): Promise<ApiResult<Competition>>
  createCompetition(creatorId: ID, input: Partial<Competition>): Promise<ApiResult<Competition>>
  submitCompetitionEntry(userId: ID, competitionId: ID, schoolId: ID, answers: Record<string, string>): Promise<ApiResult<CompetitionEntry>>
  listLeaderboards(scope: 'school' | 'individual', metric?: string): Promise<ApiResult<LeaderboardRow[]>>

  // ---- News & events ----
  listNews(): Promise<ApiResult<NewsPost[]>>
  getNews(id: ID): Promise<ApiResult<NewsPost>>
  createNews(creatorId: ID, input: Partial<NewsPost>): Promise<ApiResult<NewsPost>>
  listEvents(filters?: { kind?: string; schoolId?: ID }): Promise<ApiResult<EventItem[]>>
  getEvent(id: ID): Promise<ApiResult<EventItem>>
  createEvent(creatorId: ID, input: Partial<EventItem>): Promise<ApiResult<EventItem>>

  // ---- Marketplace ----
  listMarketplace(filters?: { kind?: 'textbook' | 'merch'; schoolId?: ID; includeAll?: boolean }): Promise<ApiResult<MarketplaceItem[]>>
  getItem(id: ID): Promise<ApiResult<MarketplaceItem>>
  createItem(sellerId: ID, input: Partial<MarketplaceItem>): Promise<ApiResult<MarketplaceItem>>
  purchase(userId: ID, itemId: ID, paymentMethod: string): Promise<ApiResult<Order>>
  listMyLibrary(userId: ID): Promise<ApiResult<LibraryItem[]>>
  listOrders(userId: ID): Promise<ApiResult<Order[]>>
  getOrder(id: ID): Promise<ApiResult<Order>>

  // ---- Payments, subscriptions, payouts ----
  subscribe(userId: ID, period: 'monthly' | 'yearly', paymentMethod: string): Promise<ApiResult<Subscription>>
  cancelSubscription(userId: ID): Promise<ApiResult<{ ok: boolean }>>
  listSubscriptions(userId: ID): Promise<ApiResult<Subscription[]>>
  listLedger(userId?: ID): Promise<ApiResult<LedgerEntry[]>>
  getBalance(userId: ID): Promise<ApiResult<number>>
  requestPayout(userId: ID, amountCedis: number, momoNumber: string, momoProvider: string): Promise<ApiResult<PayoutRequest>>
  listPayoutRequests(status?: string): Promise<ApiResult<PayoutRequest[]>>
  reviewPayoutRequest(requestId: ID, approve: boolean, reviewerId: ID, note?: string): Promise<ApiResult<PayoutRequest>>
  computeCreatorScores(period: string, poolCedis: number, actorId: ID): Promise<ApiResult<CreatorScore[]>>
  listCreatorScores(period?: string): Promise<ApiResult<CreatorScore[]>>
  setCreatorScoreWeights(weights: CreatorScoreWeights, actorId: ID): Promise<ApiResult<CreatorScoreWeights>>
  getCreatorScoreWeights(): Promise<ApiResult<CreatorScoreWeights>>
  updatePayoutLimit(userId: ID, limitCedis: number, actorId: ID): Promise<ApiResult<User>>
  getPayoutPoolHealth(): Promise<ApiResult<PayoutPoolHealth>>
  getAnalytics(): Promise<ApiResult<AnalyticsSummary>>

  // ---- Verified answers (admin) ----
  listAnswerVerifications(): Promise<ApiResult<AnswerVerification[]>>

  // ---- Admin ----
  adminLogin(username: string, password: string): Promise<ApiResult<AdminSession>>
  adminLogout(): Promise<void>
  listAllUsers(): Promise<ApiResult<User[]>>
  suspendUser(userId: ID, suspend: boolean, actorId: ID): Promise<ApiResult<User>>
  setUserVerification(userId: ID, patch: Partial<User>, actorId: ID): Promise<ApiResult<User>>
  deleteUser(userId: ID, actorId: ID): Promise<ApiResult<{ ok: boolean }>>
  setUserRole(userId: ID, role: string, actorId: ID): Promise<ApiResult<User>>
  listReports(status?: string): Promise<ApiResult<ReportItem[]>>
  reviewReport(reportId: ID, action: 'resolve' | 'dismiss' | 'remove_content', actorId: ID): Promise<ApiResult<ReportItem>>
  moderateContent(targetType: string, targetId: ID, remove: boolean, actorId: ID): Promise<ApiResult<{ ok: boolean }>>
  reviewTest(testId: ID, approve: boolean, actorId: ID): Promise<ApiResult<Test>>
  listAuditLog(): Promise<ApiResult<AdminAuditLog[]>>
  // Admin CRUD
  updateSchool(id: ID, patch: Partial<School>, actorId: ID): Promise<ApiResult<School>>
  deleteSchool(id: ID, actorId: ID): Promise<ApiResult<{ ok: boolean }>>
  updateNews(id: ID, patch: Partial<NewsPost>, actorId: ID): Promise<ApiResult<NewsPost>>
  deleteNews(id: ID, actorId: ID): Promise<ApiResult<{ ok: boolean }>>
  updateEvent(id: ID, patch: Partial<EventItem>, actorId: ID): Promise<ApiResult<EventItem>>
  deleteEvent(id: ID, actorId: ID): Promise<ApiResult<{ ok: boolean }>>
  updateCompetition(id: ID, patch: Partial<Competition>, actorId: ID): Promise<ApiResult<Competition>>
  deleteCompetition(id: ID, actorId: ID): Promise<ApiResult<{ ok: boolean }>>
  listAllTests(): Promise<ApiResult<Test[]>>
  listAllClubs(): Promise<ApiResult<Club[]>>
  deleteClubAdmin(clubId: ID, actorId: ID): Promise<ApiResult<{ ok: boolean }>>
  deleteQuestionAdmin(questionId: ID, actorId: ID): Promise<ApiResult<{ ok: boolean }>>
  deletePostAdmin(postId: ID, actorId: ID): Promise<ApiResult<{ ok: boolean }>>
  moderateContentAdmin(targetType: string, targetId: ID, remove: boolean, actorId: ID): Promise<ApiResult<{ ok: boolean }>>

  // ---- Transcripts (speech-to-text) ----
  listTranscripts(videoId?: ID): Promise<ApiResult<Transcript[]>>
  requestTranscript(req: TranscriptRequest): Promise<ApiResult<Transcript>>
}

// ---- Computed shapes ----

export interface GradeSummaryRow {
  courseName: string
  score: number
  gradeLetter: string
  gradePoint?: number
  creditHours?: number
  termName?: string
  yearName?: string
}

export interface TranscriptTerm {
  term: TermOrSemester
  grades: GradeEntry[]
  gpa?: number
  aggregate?: number
}

export interface TranscriptYear {
  year: AcademicYear
  terms: TranscriptTerm[]
  gpa?: number
  aggregate?: number
}

export interface TranscriptData {
  userId: ID
  educationLevel: EducationLevel
  years: TranscriptYear[]
  cumulativeGpa?: number
  cumulativeAggregate?: number
  computedAt: string
}

export interface LiveSessionView {
  id: ID
  classroomId: ID
  teacherId: ID
  title: string
  isPublic: boolean
  status: 'live' | 'ended' | 'scheduled'
  startedAt?: string
  endedAt?: string
  viewerCount: number
  videoUrl?: string // recording URL after end
  recordingLessonId?: ID
  whiteboardSnapshots: string[]
}

export function defaultCreatorScoreWeights(): CreatorScoreWeights {
  return {
    views: 1,
    watchMinutes: 1.5,
    likes: 2,
    shares: 3,
    enrollments: 5,
    completionRate: 4,
  }
}
