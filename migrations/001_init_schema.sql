-- Skuul D1 schema — mirrors the Supabase Postgres schema
-- Applied to the `skuul-db` D1 database

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- Drop all existing tables (fresh start)
-- ---------------------------------------------------------------------------
DROP TABLE IF EXISTS whiteboard_snapshots;
DROP TABLE IF EXISTS live_sessions;
DROP TABLE IF EXISTS transcripts;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS reports;
DROP TABLE IF EXISTS admin_audit_log;
DROP TABLE IF EXISTS documents;
DROP TABLE IF EXISTS guardian_consents;
DROP TABLE IF EXISTS teacher_verifications;
DROP TABLE IF EXISTS payouts;
DROP TABLE IF EXISTS creator_scores;
DROP TABLE IF EXISTS ledger_entries;
DROP TABLE IF EXISTS subscriptions;
DROP TABLE IF EXISTS library_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS marketplace_items;
DROP TABLE IF EXISTS events;
DROP TABLE IF EXISTS news_posts;
DROP TABLE IF EXISTS leaderboards;
DROP TABLE IF EXISTS competition_entries;
DROP TABLE IF EXISTS competitions;
DROP TABLE IF EXISTS answer_verifications;
DROP TABLE IF EXISTS test_attempts;
DROP TABLE IF EXISTS test_questions;
DROP TABLE IF EXISTS tests;
DROP TABLE IF EXISTS project_archive_entries;
DROP TABLE IF EXISTS research_outline_items;
DROP TABLE IF EXISTS research_sources;
DROP TABLE IF EXISTS research_projects;
DROP TABLE IF EXISTS post_subscriptions;
DROP TABLE IF EXISTS long_form_posts;
DROP TABLE IF EXISTS engagement_events;
DROP TABLE IF EXISTS follows;
DROP TABLE IF EXISTS reel_comments;
DROP TABLE IF EXISTS reels;
DROP TABLE IF EXISTS qa_answers;
DROP TABLE IF EXISTS qa_questions;
DROP TABLE IF EXISTS gpa_summaries;
DROP TABLE IF EXISTS grades;
DROP TABLE IF EXISTS terms_or_semesters;
DROP TABLE IF EXISTS academic_years;
DROP TABLE IF EXISTS course_progress;
DROP TABLE IF EXISTS lessons;
DROP TABLE IF EXISTS courses;
DROP TABLE IF EXISTS enrollments;
DROP TABLE IF EXISTS classrooms;
DROP TABLE IF EXISTS club_posts;
DROP TABLE IF EXISTS club_memberships;
DROP TABLE IF EXISTS clubs;
DROP TABLE IF EXISTS school_join_applications;
DROP TABLE IF EXISTS school_claims;
DROP TABLE IF EXISTS schools;
DROP TABLE IF EXISTS admin_sessions;
DROP TABLE IF EXISTS admin_credentials;
DROP TABLE IF EXISTS password_reset_tokens;
DROP TABLE IF EXISTS email_verification_codes;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS users;
DROP TABLE IF EXISTS user_otps;
DROP TABLE IF EXISTS app_config;

-- ---------------------------------------------------------------------------
-- Users
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  email_lower TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  phone TEXT,
  display_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'skuuldent',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,

  -- Education profile
  education_level TEXT NOT NULL DEFAULT 'OTHER',
  school_id TEXT,
  school_name TEXT,
  program TEXT,
  dob TEXT,
  requires_guardian INTEGER NOT NULL DEFAULT 0,
  guardian TEXT, -- JSON
  guardian_consent_status TEXT NOT NULL DEFAULT 'not_required',

  -- Teacher verification
  teacher_verification_tier TEXT NOT NULL DEFAULT 'none',
  teacher_verification_reason TEXT,
  payout_balance_limit_cedis REAL NOT NULL DEFAULT 0,
  payout_balance REAL NOT NULL DEFAULT 0,
  content_review_priority TEXT NOT NULL DEFAULT 'normal',

  -- Profile / social
  avatar_url TEXT,
  bio TEXT,
  onboarded INTEGER NOT NULL DEFAULT 0,
  email_verified INTEGER NOT NULL DEFAULT 0,
  subscribed INTEGER NOT NULL DEFAULT 0,
  locale TEXT NOT NULL DEFAULT 'en',
  is_anonymous INTEGER NOT NULL DEFAULT 0,
  default_role TEXT NOT NULL DEFAULT 'user',
  roles TEXT NOT NULL DEFAULT '[]', -- JSON array
  metadata TEXT NOT NULL DEFAULT '{}', -- JSON object
  phone_number TEXT,
  phone_number_verified INTEGER NOT NULL DEFAULT 0,
  active_mfa_type TEXT,
  disabled INTEGER NOT NULL DEFAULT 0,
  last_seen TEXT,
  email_verification_code TEXT,
  email_verification_expires TEXT
);

-- ---------------------------------------------------------------------------
-- Sessions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Email verification codes
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS email_verification_codes (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Password reset tokens
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS password_reset_tokens (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Admin credentials
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_credentials (
  id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(16)))),
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Admin sessions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  logged_in_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Schools
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS schools (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  short_name TEXT,
  levels TEXT NOT NULL DEFAULT '[]', -- JSON array
  city TEXT,
  region TEXT,
  verification_tier TEXT NOT NULL DEFAULT 'community',
  official_badge INTEGER NOT NULL DEFAULT 0,
  logo_url TEXT,
  description TEXT,
  admin_user_id TEXT REFERENCES users(id),
  merch_enabled INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- School claims
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS school_claims (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  claimant_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  proof_note TEXT NOT NULL,
  evidence_type TEXT NOT NULL DEFAULT 'admin_diligence',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  reviewed_at TEXT
);

-- ---------------------------------------------------------------------------
-- School join applications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS school_join_applications (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  reviewed_at TEXT
);

-- ---------------------------------------------------------------------------
-- Clubs
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clubs (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  school_id TEXT REFERENCES schools(id),
  affiliation_status TEXT NOT NULL DEFAULT 'independent',
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Club memberships
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS club_memberships (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'member',
  joined_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Club posts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS club_posts (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Classrooms
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS classrooms (
  id TEXT PRIMARY KEY,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  subject TEXT NOT NULL,
  education_level TEXT NOT NULL,
  description TEXT,
  is_paid INTEGER NOT NULL DEFAULT 0,
  price_cedis REAL NOT NULL DEFAULT 0,
  is_public INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Enrollments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS enrollments (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  payment_method TEXT,
  enrolled_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Courses
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  education_level TEXT NOT NULL,
  subject TEXT NOT NULL,
  topic TEXT,
  description TEXT,
  credit_hours REAL NOT NULL DEFAULT 0,
  is_official INTEGER NOT NULL DEFAULT 0,
  teacher_id TEXT REFERENCES users(id),
  classroom_id TEXT REFERENCES classrooms(id),
  price_cedis REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Lessons
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  classroom_id TEXT REFERENCES classrooms(id),
  course_id TEXT REFERENCES courses(id),
  title TEXT NOT NULL,
  content_type TEXT NOT NULL DEFAULT 'text',
  content_markdown TEXT,
  video_url TEXT,
  video_low_url TEXT,
  transcript_id TEXT,
  "order" INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Course progress
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS course_progress (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  lesson_id TEXT REFERENCES lessons(id),
  completed INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Academic years
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS academic_years (
  id TEXT PRIMARY KEY,
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Terms / semesters
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS terms_or_semesters (
  id TEXT PRIMARY KEY,
  academic_year_id TEXT REFERENCES academic_years(id),
  school_id TEXT NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'term',
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Grades
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS grades (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  classroom_id TEXT REFERENCES classrooms(id),
  course_id TEXT REFERENCES courses(id),
  score REAL NOT NULL,
  max_score REAL NOT NULL DEFAULT 100,
  grade_letter TEXT,
  term TEXT,
  academic_year TEXT,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- GPA summaries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS gpa_summaries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  academic_year TEXT,
  gpa REAL,
  aggregate REAL,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Q&A questions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS qa_questions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject TEXT NOT NULL,
  title TEXT NOT NULL,
  body_markdown TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Q&A answers
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS qa_answers (
  id TEXT PRIMARY KEY,
  question_id TEXT NOT NULL REFERENCES qa_questions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body_markdown TEXT NOT NULL,
  upvotes INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Reels
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reels (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  subject TEXT,
  education_level TEXT,
  video_url TEXT,
  video_low_url TEXT,
  thumb_url TEXT,
  duration_sec INTEGER,
  source_kind TEXT,
  source_lesson_id TEXT,
  transcript_id TEXT,
  moderation_status TEXT NOT NULL DEFAULT 'approved',
  reported INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Reel comments
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reel_comments (
  id TEXT PRIMARY KEY,
  reel_id TEXT NOT NULL REFERENCES reels(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Follows
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS follows (
  id TEXT PRIMARY KEY,
  follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'creator',
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Engagement events
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS engagement_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Long-form posts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS long_form_posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body_markdown TEXT NOT NULL,
  draft INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Post subscriptions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS post_subscriptions (
  id TEXT PRIMARY KEY,
  subscriber_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Research projects
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS research_projects (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Research sources
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS research_sources (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT,
  type TEXT NOT NULL DEFAULT 'web',
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Research outline items
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS research_outline_items (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES research_projects(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  "order" INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Project archive entries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS project_archive_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  level TEXT NOT NULL DEFAULT 'OTHER',
  kind TEXT NOT NULL DEFAULT 'project',
  file_url TEXT,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Tests
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tests (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  exam_type TEXT NOT NULL,
  subject TEXT NOT NULL,
  education_level TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'past_questions',
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  question_count INTEGER NOT NULL DEFAULT 0,
  creator_id TEXT REFERENCES users(id),
  classroom_id TEXT REFERENCES classrooms(id),
  is_public INTEGER NOT NULL DEFAULT 1,
  review_status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Test questions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS test_questions (
  id TEXT PRIMARY KEY,
  test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  "order" INTEGER NOT NULL DEFAULT 0,
  question_markdown TEXT NOT NULL,
  options TEXT, -- JSON
  correct_answer TEXT,
  solution_markdown TEXT,
  marks REAL NOT NULL DEFAULT 1,
  kind TEXT NOT NULL DEFAULT 'multiple_choice'
);

-- ---------------------------------------------------------------------------
-- Test attempts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS test_attempts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_id TEXT NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
  score REAL NOT NULL DEFAULT 0,
  max_score REAL NOT NULL DEFAULT 0,
  answers TEXT NOT NULL DEFAULT '{}', -- JSON
  submitted_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Answer verifications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS answer_verifications (
  id TEXT PRIMARY KEY,
  verifier_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  verified INTEGER NOT NULL DEFAULT 0,
  note TEXT,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Competitions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS competitions (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT,
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Competition entries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS competition_entries (
  id TEXT PRIMARY KEY,
  competition_id TEXT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  school_id TEXT REFERENCES schools(id),
  answers TEXT NOT NULL DEFAULT '{}', -- JSON
  score REAL NOT NULL DEFAULT 0,
  submitted_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Leaderboards
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS leaderboards (
  id TEXT PRIMARY KEY,
  scope TEXT NOT NULL,
  metric TEXT NOT NULL,
  user_id TEXT REFERENCES users(id),
  school_id TEXT REFERENCES schools(id),
  score REAL NOT NULL DEFAULT 0,
  rank INTEGER NOT NULL DEFAULT 0,
  period TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- News posts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS news_posts (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body_markdown TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Events
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  kind TEXT NOT NULL DEFAULT 'other',
  school_id TEXT REFERENCES schools(id),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Marketplace items
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS marketplace_items (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  kind TEXT NOT NULL DEFAULT 'textbook',
  school_id TEXT REFERENCES schools(id),
  price_cedis REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
  payment_method TEXT NOT NULL,
  amount_cedis REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Library items
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS library_items (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL REFERENCES marketplace_items(id) ON DELETE CASCADE,
  purchased_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Subscriptions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period TEXT NOT NULL DEFAULT 'monthly',
  payment_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  started_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Ledger entries
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ledger_entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  amount_cedis REAL NOT NULL DEFAULT 0,
  note TEXT,
  reference_id TEXT,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Creator scores
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS creator_scores (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  period TEXT NOT NULL,
  score REAL NOT NULL DEFAULT 0,
  views INTEGER NOT NULL DEFAULT 0,
  watch_minutes REAL NOT NULL DEFAULT 0,
  likes INTEGER NOT NULL DEFAULT 0,
  shares INTEGER NOT NULL DEFAULT 0,
  enrollments INTEGER NOT NULL DEFAULT 0,
  completion_rate REAL NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Payouts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS payouts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_cedis REAL NOT NULL DEFAULT 0,
  momo_number TEXT NOT NULL,
  momo_provider TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES users(id),
  note TEXT
);

-- ---------------------------------------------------------------------------
-- Teacher verifications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS teacher_verifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  tier TEXT NOT NULL DEFAULT 'none',
  statement TEXT,
  school_id TEXT REFERENCES schools(id),
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Guardian consents
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS guardian_consents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guardian_name TEXT NOT NULL,
  guardian_phone TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Documents
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  url TEXT NOT NULL,
  uploaded_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Admin audit log
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin_audit_log (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  detail TEXT,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Reports
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TEXT NOT NULL,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES users(id)
);

-- ---------------------------------------------------------------------------
-- Notifications
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  read INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Transcripts
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS transcripts (
  id TEXT PRIMARY KEY,
  video_id TEXT NOT NULL,
  video_kind TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  status TEXT NOT NULL DEFAULT 'pending',
  transcript_text TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Live sessions
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS live_sessions (
  id TEXT PRIMARY KEY,
  classroom_id TEXT NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'scheduled',
  started_at TEXT,
  ended_at TEXT,
  viewer_count INTEGER NOT NULL DEFAULT 0,
  video_url TEXT,
  recording_lesson_id TEXT REFERENCES lessons(id),
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Whiteboard snapshots
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS whiteboard_snapshots (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES live_sessions(id) ON DELETE CASCADE,
  data_url TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users(email_lower);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
CREATE INDEX IF NOT EXISTS idx_schools_admin_user_id ON schools(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_clubs_creator_id ON clubs(creator_id);
CREATE INDEX IF NOT EXISTS idx_classrooms_teacher_id ON classrooms(teacher_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_user_id ON enrollments(user_id);
CREATE INDEX IF NOT EXISTS idx_courses_teacher_id ON courses(teacher_id);
CREATE INDEX IF NOT EXISTS idx_reels_user_id ON reels(user_id);
CREATE INDEX IF NOT EXISTS idx_reels_created_at ON reels(created_at);
CREATE INDEX IF NOT EXISTS idx_qa_questions_user_id ON qa_questions(user_id);
CREATE INDEX IF NOT EXISTS idx_long_form_posts_user_id ON long_form_posts(user_id);
CREATE INDEX IF NOT EXISTS idx_payouts_user_id ON payouts(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_seller_id ON marketplace_items(seller_id);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON orders(user_id);

-- ---------------------------------------------------------------------------
-- Seed admin account
-- ---------------------------------------------------------------------------
-- Admin username: ashonlogist, password: Ashinting@1st
INSERT OR IGNORE INTO admin_credentials (id, username, password_hash)
VALUES ('admin_1', 'ashonlogist', 'cc744cc05f31a69e7150266c7c24a365c88ae950f12c1d9eddf2df9b077fafe6');
