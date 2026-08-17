-- ---------------------------------------------------------------------------
-- Skuul — Supabase schema (initial migration)
--
-- Combined from original migrations 0001 through 0008.
-- Auth lives in auth.users (built-in). Profile in public.users, synced via trigger.
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- USERS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text UNIQUE,
  phone text,
  display_name text,
  role text NOT NULL DEFAULT 'skuuldent' CHECK (role IN ('skuuldent', 'teacher', 'school_admin', 'platform_admin')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  education_level text,
  school_id text,
  school_name text,
  program text,
  dob date,
  requires_guardian boolean NOT NULL DEFAULT false,
  guardian jsonb,
  guardian_consent_status text NOT NULL DEFAULT 'not_required'
    CHECK (guardian_consent_status IN ('not_required', 'pending', 'consented', 'denied')),
  teacher_verification_tier text NOT NULL DEFAULT 'none'
    CHECK (teacher_verification_tier IN ('none', 'self_attested', 'probation', 'vouched', 'verified')),
  teacher_verification_reason text,
  payout_balance_limit_cedis numeric NOT NULL DEFAULT 0,
  payout_balance numeric NOT NULL DEFAULT 0,
  content_review_priority text NOT NULL DEFAULT 'normal',
  avatar_url text,
  bio text,
  local_language text,
  onboarded boolean NOT NULL DEFAULT false,
  subscribed boolean NOT NULL DEFAULT false,
  suspended boolean NOT NULL DEFAULT false,
  -- auth sync columns
  email_verified boolean NOT NULL DEFAULT false,
  locale text DEFAULT 'en',
  is_anonymous boolean DEFAULT false,
  default_role text DEFAULT 'user',
  roles jsonb DEFAULT '["user"]'::jsonb,
  metadata jsonb DEFAULT '{}'::jsonb,
  phone_number text,
  phone_number_verified boolean DEFAULT false,
  active_mfa_type text,
  disabled boolean DEFAULT false,
  last_seen timestamptz
);

-- ---------------------------------------------------------------------------
-- OTPs (for email verification)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_otps (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  otp text NOT NULL,
  purpose text NOT NULL DEFAULT 'verify_email',
  created_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  used boolean DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_user_otps_user_id ON public.user_otps(user_id);
CREATE INDEX IF NOT EXISTS idx_user_otps_otp ON public.user_otps(otp);

-- ---------------------------------------------------------------------------
-- APP CONFIG
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.app_config (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.app_config (key, value) VALUES
  ('admin.username', 'ashonlogist'),
  ('admin.password_hash', '982afc2fb734aef2eea91b0f54a5bbf4f41d4042db3c9fc433dd2b36efe9ca7c'),
  ('livekit.url', 'wss://skuul-1ahymsph.livekit.cloud'),
  ('livekit.api_key', 'APIDhmqqUnT4JBp'),
  ('livekit.api_secret', 'qlkmY1G4y00gWprvvC5NKtRfqbaYADBQ2XoxDkk7h6b'),
  ('asr.provider', 'mock')
ON CONFLICT (key) DO NOTHING;

-- ---------------------------------------------------------------------------
-- SCHOOLS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.schools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  short_name text,
  levels text[] NOT NULL DEFAULT '{}',
  city text,
  region text,
  verification_tier text NOT NULL DEFAULT 'unverified'
    CHECK (verification_tier IN ('unverified', 'official', 'admin_diligence')),
  official_badge boolean NOT NULL DEFAULT false,
  admin_user_id text,
  merch_enabled boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- CLUBS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.school_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  claimant_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  evidence_type text NOT NULL CHECK (evidence_type IN ('official_email', 'document', 'admin_diligence')),
  proof_note text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.school_join_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.clubs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  creator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  school_id uuid REFERENCES public.schools(id) ON DELETE SET NULL,
  affiliation_status text NOT NULL DEFAULT 'unaffiliated' CHECK (affiliation_status IN ('unaffiliated', 'pending', 'affiliated')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.club_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('member', 'admin')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (club_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.club_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  club_id uuid NOT NULL REFERENCES public.clubs(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- CLASSROOMS / COURSES / LESSONS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.classrooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  subject text,
  education_level text,
  description text,
  is_paid boolean NOT NULL DEFAULT false,
  price_cedis numeric NOT NULL DEFAULT 0,
  is_public boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.enrollments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active',
  payment_method text,
  amount_paid_cedis numeric NOT NULL DEFAULT 0,
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (classroom_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.courses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  education_level text,
  subject text,
  topic text,
  description text,
  credit_hours numeric NOT NULL DEFAULT 0,
  is_official boolean NOT NULL DEFAULT false,
  teacher_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE SET NULL,
  price_cedis numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.lessons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE CASCADE,
  course_id uuid REFERENCES public.courses(id) ON DELETE CASCADE,
  title text NOT NULL,
  content_type text NOT NULL DEFAULT 'video' CHECK (content_type IN ('video', 'markdown', 'quiz')),
  content_markdown text,
  video_url text,
  video_low_url text,
  transcript_id uuid,
  duration_sec integer NOT NULL DEFAULT 0,
  "order" integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.course_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  course_id uuid NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lesson_progress jsonb NOT NULL DEFAULT '{}',
  completed_at timestamptz,
  streak_days integer NOT NULL DEFAULT 0,
  last_visited_at timestamptz,
  percent_complete numeric NOT NULL DEFAULT 0,
  UNIQUE (course_id, user_id)
);

-- ---------------------------------------------------------------------------
-- ACADEMIC STRUCTURE
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.academic_years (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  name text NOT NULL,
  start_date date,
  end_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.terms_or_semesters (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  academic_year_id uuid REFERENCES public.academic_years(id) ON DELETE CASCADE,
  name text NOT NULL,
  kind text NOT NULL DEFAULT 'term' CHECK (kind IN ('term', 'semester')),
  start_date date,
  end_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- GRADES / GPA
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.grades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  term_or_semester_id uuid,
  academic_year_id uuid,
  course_id uuid,
  course_name text NOT NULL,
  credit_hours numeric,
  score numeric NOT NULL,
  grade_letter text,
  grade_point numeric,
  kind text NOT NULL CHECK (kind IN ('jhs_shs', 'university')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.gpa_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  academic_year_id uuid,
  term_or_semester_id uuid,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  gpa numeric,
  aggregate numeric,
  credit_hours_taken numeric,
  is_cumulative boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- Q&A
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.qa_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body_markdown text NOT NULL,
  subject text,
  education_level text,
  image_url text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'answered', 'closed')),
  reported boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.qa_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.qa_questions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body_markdown text NOT NULL,
  is_teacher_answer boolean NOT NULL DEFAULT false,
  verified boolean NOT NULL DEFAULT false,
  upvotes integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- REELS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  subject text,
  education_level text,
  video_url text NOT NULL,
  video_low_url text,
  thumb_url text,
  duration_sec integer NOT NULL DEFAULT 0,
  source_kind text,
  source_lesson_id uuid,
  transcript_id uuid,
  moderation_status text NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'approved', 'removed')),
  reported boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reel_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reel_id uuid NOT NULL REFERENCES public.reels(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  reported boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- SOCIAL GRAPH
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.follows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  follower_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id uuid NOT NULL,
  following_kind text NOT NULL DEFAULT 'creator' CHECK (following_kind IN ('creator', 'long_form', 'school')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (follower_id, following_id, following_kind)
);

CREATE TABLE IF NOT EXISTS public.engagement_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('reel', 'lesson', 'live', 'course')),
  target_id uuid NOT NULL,
  event_type text NOT NULL CHECK (event_type IN ('watch', 'completion', 'like', 'comment', 'share', 'follow', 'rewatch')),
  weight numeric NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- LONG-FORM POSTS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.long_form_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body_markdown text NOT NULL,
  cover_image_url text,
  visibility text NOT NULL DEFAULT 'public',
  tags text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'published', 'removed')),
  reported boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.post_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subscriber_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  author_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (subscriber_id, author_id)
);

-- ---------------------------------------------------------------------------
-- RESEARCH
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.research_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  level text,
  kind text NOT NULL DEFAULT 'project_work' CHECK (kind IN ('sba', 'project_work', 'thesis', 'dissertation')),
  status text NOT NULL DEFAULT 'active',
  member_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.research_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  authors text,
  url text,
  citation_style text NOT NULL DEFAULT 'APA' CHECK (citation_style IN ('APA', 'MLA', 'Chicago')),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.research_outline_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.research_projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  notes text,
  "order" integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS public.project_archive_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  level text,
  kind text NOT NULL DEFAULT 'project_work' CHECK (kind IN ('sba', 'project_work', 'thesis', 'dissertation')),
  subject text,
  school_name text,
  year text,
  author_name text,
  abstract_markdown text,
  file_url text,
  moderation_status text NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'approved', 'removed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- TESTS / ASSESSMENTS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  exam_type text NOT NULL DEFAULT 'BECE' CHECK (exam_type IN ('BECE', 'WASSCE', 'GCE', 'CUSTOM')),
  subject text,
  education_level text,
  kind text NOT NULL DEFAULT 'practice' CHECK (kind IN ('practice', 'mock', 'paper')),
  duration_minutes integer NOT NULL DEFAULT 60,
  question_count integer NOT NULL DEFAULT 0,
  creator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  classroom_id uuid REFERENCES public.classrooms(id) ON DELETE SET NULL,
  is_public boolean NOT NULL DEFAULT false,
  review_status text NOT NULL DEFAULT 'pending_review' CHECK (review_status IN ('pending_review', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.test_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  "order" integer NOT NULL DEFAULT 0,
  question_markdown text NOT NULL,
  options jsonb,
  correct_answer text,
  solution_markdown text,
  marks numeric NOT NULL DEFAULT 1,
  kind text NOT NULL DEFAULT 'objective' CHECK (kind IN ('objective', 'theory'))
);

CREATE TABLE IF NOT EXISTS public.test_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  started_at timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  answers jsonb NOT NULL DEFAULT '{}',
  score numeric NOT NULL DEFAULT 0,
  max_score numeric NOT NULL DEFAULT 0,
  auto_graded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.answer_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid REFERENCES public.qa_questions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  result text NOT NULL DEFAULT 'verified',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- COMPETITIONS / LEADERBOARDS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.competitions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  mode text NOT NULL DEFAULT 'inter_school' CHECK (mode IN ('inter_school', 'intra_school', 'open')),
  status text NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'live', 'completed', 'cancelled')),
  level text,
  start_at timestamptz NOT NULL,
  end_at timestamptz NOT NULL,
  round_duration_minutes integer NOT NULL DEFAULT 10,
  question_bank_test_ids uuid[] NOT NULL DEFAULT '{}',
  schools uuid[] NOT NULL DEFAULT '{}',
  creator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.competition_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id uuid NOT NULL REFERENCES public.competitions(id) ON DELETE CASCADE,
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  score numeric NOT NULL DEFAULT 0,
  answered_questions text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.leaderboards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL CHECK (scope IN ('school', 'individual')),
  user_id uuid,
  school_id uuid,
  metric text NOT NULL DEFAULT 'overall',
  score numeric NOT NULL DEFAULT 0,
  period text NOT NULL DEFAULT 'all_time',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- CONTENT
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.news_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  body_markdown text NOT NULL,
  category text NOT NULL DEFAULT 'news',
  is_pinned boolean NOT NULL DEFAULT false,
  created_by_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz,
  kind text NOT NULL DEFAULT 'academic',
  school_id uuid REFERENCES public.schools(id) ON DELETE CASCADE,
  reminder_sent boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- MARKETPLACE
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.marketplace_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL DEFAULT 'note' CHECK (kind IN ('note', 'past_question', 'template', 'service', 'merch')),
  title text NOT NULL,
  description text,
  price_cedis numeric NOT NULL DEFAULT 0,
  cover_url text,
  file_url text,
  school_id uuid REFERENCES public.schools(id) ON DELETE SET NULL,
  seller_id uuid,
  seller_kind text NOT NULL DEFAULT 'skuuldent' CHECK (seller_kind IN ('skuuldent', 'school')),
  moderation_status text NOT NULL DEFAULT 'pending' CHECK (moderation_status IN ('pending', 'approved', 'removed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  buyer_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  items jsonb NOT NULL DEFAULT '[]',
  total_cedis numeric NOT NULL DEFAULT 0,
  currency text NOT NULL DEFAULT 'GHS',
  payment_method text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid', 'failed', 'refunded')),
  provider_ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.library_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id uuid NOT NULL REFERENCES public.marketplace_items(id) ON DELETE CASCADE,
  purchased_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, item_id)
);

-- ---------------------------------------------------------------------------
-- SUBSCRIPTIONS / BILLING
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled', 'past_due')),
  period text NOT NULL DEFAULT 'monthly' CHECK (period IN ('monthly', 'yearly')),
  price_cedis numeric NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT now(),
  next_billing_at timestamptz,
  provider_ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type text NOT NULL CHECK (type IN ('purchase', 'payout', 'earnings', 'subscription', 'refund', 'adjustment')),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_cedis numeric NOT NULL DEFAULT 0,
  reference_id text,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- CREATOR ECONOMY
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.creator_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  period text NOT NULL,
  views integer NOT NULL DEFAULT 0,
  watch_minutes numeric NOT NULL DEFAULT 0,
  likes integer NOT NULL DEFAULT 0,
  shares integer NOT NULL DEFAULT 0,
  enrollments integer NOT NULL DEFAULT 0,
  score numeric NOT NULL DEFAULT 0,
  allocated_cedis numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payouts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount_cedis numeric NOT NULL DEFAULT 0,
  momo_number text,
  momo_provider text CHECK (momo_provider IN ('mtn_momo', 'vodafone_cash', 'airteltigo_money')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'denied', 'paid', 'failed')),
  reviewed_by text,
  reviewed_at timestamptz,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.creator_weight_config (
  key text PRIMARY KEY,
  value numeric NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- TRUST & SAFETY
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.teacher_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  tier text NOT NULL DEFAULT 'self_attested' CHECK (tier IN ('self_attested', 'probation', 'vouched', 'verified')),
  statement text,
  school_id uuid REFERENCES public.schools(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.guardian_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  guardian_name text NOT NULL,
  guardian_phone text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'consented', 'denied')),
  consented_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- ADMIN / MODERATION
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id text,
  action text NOT NULL,
  target_type text,
  target_id text,
  detail text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  reason text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- NOTIFICATIONS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'general',
  title text NOT NULL,
  body text,
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- TRANSCRIPTS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.transcripts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  video_id text NOT NULL,
  video_kind text NOT NULL DEFAULT 'reel',
  language text NOT NULL DEFAULT 'en',
  segments jsonb NOT NULL DEFAULT '[]',
  status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'ready', 'failed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- LIVE SESSIONS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.live_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  classroom_id uuid NOT NULL REFERENCES public.classrooms(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  is_public boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'live' CHECK (status IN ('scheduled', 'live', 'ended')),
  started_at timestamptz,
  ended_at timestamptz,
  viewer_count integer NOT NULL DEFAULT 0,
  video_url text,
  recording_lesson_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.whiteboard_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.live_sessions(id) ON DELETE CASCADE,
  data_url text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- DOCUMENTS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'id',
  file_url text NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ---------------------------------------------------------------------------
-- INDEXES
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users (role);
CREATE INDEX IF NOT EXISTS idx_schools_verification ON public.schools (verification_tier);
CREATE INDEX IF NOT EXISTS idx_enrollments_user ON public.enrollments (user_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_classroom ON public.enrollments (classroom_id);
CREATE INDEX IF NOT EXISTS idx_lessons_classroom ON public.lessons (classroom_id);
CREATE INDEX IF NOT EXISTS idx_lessons_course ON public.lessons (course_id);
CREATE INDEX IF NOT EXISTS idx_course_progress_user ON public.course_progress (user_id);
CREATE INDEX IF NOT EXISTS idx_qa_questions_status ON public.qa_questions (status);
CREATE INDEX IF NOT EXISTS idx_qa_answers_question ON public.qa_answers (question_id);
CREATE INDEX IF NOT EXISTS idx_reels_moderation ON public.reels (moderation_status);
CREATE INDEX IF NOT EXISTS idx_engagement_user ON public.engagement_events (user_id);
CREATE INDEX IF NOT EXISTS idx_engagement_target ON public.engagement_events (target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_long_form_status ON public.long_form_posts (status);
CREATE INDEX IF NOT EXISTS idx_tests_review ON public.tests (review_status);
CREATE INDEX IF NOT EXISTS idx_test_questions_test ON public.test_questions (test_id);
CREATE INDEX IF NOT EXISTS idx_test_attempts_user ON public.test_attempts (user_id);
CREATE INDEX IF NOT EXISTS idx_competitions_status ON public.competitions (status);
CREATE INDEX IF NOT EXISTS idx_events_starts ON public.events (starts_at);
CREATE INDEX IF NOT EXISTS idx_marketplace_moderation ON public.marketplace_items (moderation_status);
CREATE INDEX IF NOT EXISTS idx_creator_scores_period ON public.creator_scores (period);
CREATE INDEX IF NOT EXISTS idx_payouts_status ON public.payouts (status);
CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports (status);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications (user_id);

-- ---------------------------------------------------------------------------
-- ROW LEVEL SECURITY
-- ---------------------------------------------------------------------------
-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_otps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_join_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clubs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.club_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.classrooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.course_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.academic_years ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.terms_or_semesters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.grades ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gpa_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qa_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qa_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reels ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reel_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.engagement_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.long_form_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.research_outline_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_archive_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.answer_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competition_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketplace_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.library_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_weight_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guardian_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transcripts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whiteboard_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

-- Service role bypasses RLS (no policies needed for service_role key).
-- The DataProvider uses the service role key, so all queries go through.
-- If you later add anon/authenticated roles, add policies here.

-- ---------------------------------------------------------------------------
-- TRIGGER: auto-create user profile on signup
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger AS $$
BEGIN
  INSERT INTO public.users (id, email, display_name, email_verified, created_at, updated_at)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'displayName', NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.email_confirmed_at IS NOT NULL, false),
    NEW.created_at,
    now()
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ---------------------------------------------------------------------------
-- TRIGGER: sync updated_at on public.users
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_updated_at()
RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at();

-- ---------------------------------------------------------------------------
-- RPC: increment payout_balance (used by creator-scoring)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.increment_payout_balance(uid uuid, amount numeric)
RETURNS void AS $$
BEGIN
  UPDATE public.users SET payout_balance = payout_balance + amount WHERE id = uid;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
