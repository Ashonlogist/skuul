-- RLS Policies for Skuul (Supabase)
-- Enables authenticated users to read/write their own data, and anon to read public data.

-- ============================================================
-- USERS
-- ============================================================
CREATE POLICY "users_select_own" ON public.users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "users_update_own" ON public.users
  FOR UPDATE USING (auth.uid() = id);

-- ============================================================
-- APP_CONFIG
-- ============================================================
CREATE POLICY "app_config_select_auth" ON public.app_config
  FOR SELECT USING (true);

-- ============================================================
-- SCHOOLS (public read)
-- ============================================================
CREATE POLICY "schools_select" ON public.schools
  FOR SELECT USING (true);

CREATE POLICY "school_claims_select" ON public.school_claims
  FOR SELECT USING (true);

CREATE POLICY "join_apps_select_own" ON public.school_join_applications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "join_apps_insert_own" ON public.school_join_applications
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- ACADEMIC YEARS / TERMS
-- ============================================================
CREATE POLICY "academic_years_select" ON public.academic_years
  FOR SELECT USING (true);

CREATE POLICY "terms_select" ON public.terms_or_semesters
  FOR SELECT USING (true);

-- ============================================================
-- COURSES / LESSONS (public read)
-- ============================================================
CREATE POLICY "courses_select" ON public.courses
  FOR SELECT USING (true);

CREATE POLICY "lessons_select" ON public.lessons
  FOR SELECT USING (true);

-- ============================================================
-- COURSE PROGRESS (own only)
-- ============================================================
CREATE POLICY "course_progress_select_own" ON public.course_progress
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "course_progress_insert_own" ON public.course_progress
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "course_progress_update_own" ON public.course_progress
  FOR UPDATE USING (auth.uid() = user_id);

-- ============================================================
-- GRADES (own only)
-- ============================================================
CREATE POLICY "grades_select_own" ON public.grades
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "gpa_select_own" ON public.gpa_summaries
  FOR SELECT USING (auth.uid() = user_id);

-- ============================================================
-- REELS (public read, own write)
-- ============================================================
CREATE POLICY "reels_select" ON public.reels
  FOR SELECT USING (true);

CREATE POLICY "reels_insert_own" ON public.reels
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "reels_update_own" ON public.reels
  FOR UPDATE USING (auth.uid() = user_id);

CREATE POLICY "reels_delete_own" ON public.reels
  FOR DELETE USING (auth.uid() = user_id);

CREATE POLICY "reel_comments_select" ON public.reel_comments
  FOR SELECT USING (true);

CREATE POLICY "reel_comments_insert_own" ON public.reel_comments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- FOLLOWS
-- ============================================================
CREATE POLICY "follows_select" ON public.follows
  FOR SELECT USING (true);

CREATE POLICY "follows_insert_own" ON public.follows
  FOR INSERT WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "follows_delete_own" ON public.follows
  FOR DELETE USING (auth.uid() = follower_id);

-- ============================================================
-- ENGAGEMENT EVENTS
-- ============================================================
CREATE POLICY "engagement_select_own" ON public.engagement_events
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "engagement_insert_own" ON public.engagement_events
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- Q&A
-- ============================================================
CREATE POLICY "qa_questions_select" ON public.qa_questions
  FOR SELECT USING (true);

CREATE POLICY "qa_questions_insert_own" ON public.qa_questions
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "qa_answers_select" ON public.qa_answers
  FOR SELECT USING (true);

CREATE POLICY "qa_answers_insert_own" ON public.qa_answers
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- LONG-FORM POSTS
-- ============================================================
CREATE POLICY "posts_select" ON public.long_form_posts
  FOR SELECT USING (true);

CREATE POLICY "posts_insert_own" ON public.long_form_posts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "posts_update_own" ON public.long_form_posts
  FOR UPDATE USING (auth.uid() = user_id);

-- ============================================================
-- POST SUBSCRIPTIONS
-- ============================================================
CREATE POLICY "post_subscriptions_select_own" ON public.post_subscriptions
  FOR SELECT USING (auth.uid() = subscriber_id);

CREATE POLICY "post_subscriptions_insert_own" ON public.post_subscriptions
  FOR INSERT WITH CHECK (auth.uid() = subscriber_id);

-- ============================================================
-- CLASSROOMS / ENROLLMENTS
-- ============================================================
CREATE POLICY "classrooms_select" ON public.classrooms
  FOR SELECT USING (true);

CREATE POLICY "enrollments_select_own" ON public.enrollments
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "enrollments_insert_own" ON public.enrollments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- TESTS / QUESTIONS
-- ============================================================
CREATE POLICY "tests_select" ON public.tests
  FOR SELECT USING (true);

CREATE POLICY "test_questions_select" ON public.test_questions
  FOR SELECT USING (true);

-- ============================================================
-- TEST ATTEMPTS
-- ============================================================
CREATE POLICY "test_attempts_select_own" ON public.test_attempts
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "test_attempts_insert_own" ON public.test_attempts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- ANSWER VERIFICATIONS
-- ============================================================
CREATE POLICY "answer_verifications_select" ON public.answer_verifications
  FOR SELECT USING (true);

CREATE POLICY "answer_verifications_insert_own" ON public.answer_verifications
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- COMPETITIONS / ENTRIES / LEADERBOARDS
-- ============================================================
CREATE POLICY "competitions_select" ON public.competitions
  FOR SELECT USING (true);

CREATE POLICY "competition_entries_select" ON public.competition_entries
  FOR SELECT USING (true);

CREATE POLICY "leaderboards_select" ON public.leaderboards
  FOR SELECT USING (true);

-- ============================================================
-- NEWS / EVENTS / MARKETPLACE
-- ============================================================
CREATE POLICY "news_select" ON public.news_posts
  FOR SELECT USING (true);

CREATE POLICY "events_select" ON public.events
  FOR SELECT USING (true);

CREATE POLICY "marketplace_select" ON public.marketplace_items
  FOR SELECT USING (true);

-- ============================================================
-- ORDERS (uses buyer_id)
-- ============================================================
CREATE POLICY "orders_select_own" ON public.orders
  FOR SELECT USING (auth.uid() = buyer_id);

CREATE POLICY "orders_insert_own" ON public.orders
  FOR INSERT WITH CHECK (auth.uid() = buyer_id);

-- ============================================================
-- LIBRARY
-- ============================================================
CREATE POLICY "library_select_own" ON public.library_items
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "library_insert_own" ON public.library_items
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- SUBSCRIPTIONS
-- ============================================================
CREATE POLICY "subscriptions_select_own" ON public.subscriptions
  FOR SELECT USING (auth.uid() = user_id);

-- ============================================================
-- LEDGER
-- ============================================================
CREATE POLICY "ledger_select_own" ON public.ledger_entries
  FOR SELECT USING (auth.uid() = user_id);

-- ============================================================
-- CREATOR SCORES
-- ============================================================
CREATE POLICY "creator_scores_select_own" ON public.creator_scores
  FOR SELECT USING (auth.uid() = user_id);

-- ============================================================
-- PAYOUTS
-- ============================================================
CREATE POLICY "payouts_select_own" ON public.payouts
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "payouts_insert_own" ON public.payouts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- TEACHER VERIFICATIONS
-- ============================================================
CREATE POLICY "teacher_verifications_select" ON public.teacher_verifications
  FOR SELECT USING (true);

-- ============================================================
-- GUARDIAN CONSENTS
-- ============================================================
CREATE POLICY "guardian_consents_select_own" ON public.guardian_consents
  FOR SELECT USING (auth.uid() = user_id);

-- ============================================================
-- ADMIN AUDIT LOG / REPORTS
-- ============================================================
CREATE POLICY "admin_audit_select" ON public.admin_audit_log
  FOR SELECT USING (true);

CREATE POLICY "reports_select" ON public.reports
  FOR SELECT USING (true);

CREATE POLICY "reports_insert_own" ON public.reports
  FOR INSERT WITH CHECK (auth.uid() = reporter_id);

-- ============================================================
-- NOTIFICATIONS
-- ============================================================
CREATE POLICY "notifications_select_own" ON public.notifications
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "notifications_update_own" ON public.notifications
  FOR UPDATE USING (auth.uid() = user_id);

-- ============================================================
-- TRANSCRIPTS / LIVE SESSIONS
-- ============================================================
CREATE POLICY "transcripts_select" ON public.transcripts
  FOR SELECT USING (true);

CREATE POLICY "live_sessions_select" ON public.live_sessions
  FOR SELECT USING (true);

-- ============================================================
-- CLUBS
-- ============================================================
CREATE POLICY "clubs_select" ON public.clubs
  FOR SELECT USING (true);

CREATE POLICY "club_memberships_select" ON public.club_memberships
  FOR SELECT USING (true);

CREATE POLICY "club_memberships_insert_own" ON public.club_memberships
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "club_posts_select" ON public.club_posts
  FOR SELECT USING (true);

CREATE POLICY "club_posts_insert_own" ON public.club_posts
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- ============================================================
-- RESEARCH
-- ============================================================
CREATE POLICY "research_projects_select_own" ON public.research_projects
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "research_projects_insert_own" ON public.research_projects
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "archive_select" ON public.project_archive_entries
  FOR SELECT USING (true);

-- ============================================================
-- DOCUMENTS
-- ============================================================
CREATE POLICY "documents_select_own" ON public.documents
  FOR SELECT USING (auth.uid() = user_id);

-- ============================================================
-- USER_OTPS (insert only, for OTP flow)
-- ============================================================
CREATE POLICY "user_otps_insert" ON public.user_otps
  FOR INSERT WITH CHECK (true);

-- ============================================================
-- WHITEBOARD SNAPSHOTS
-- ============================================================
CREATE POLICY "whiteboard_select" ON public.whiteboard_snapshots
  FOR SELECT USING (true);
