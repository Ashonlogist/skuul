// ---------------------------------------------------------------------------
// Pages Functions API — Cloudflare D1 backend for Skuul.
//
// All frontend requests go through /api/... and are handled here.
// D1 binding: env.DB (configured in wrangler.jsonc)
// ---------------------------------------------------------------------------

import type { APIContext } from '@cloudflare/workers-types/experimental'

// Allowed tables for generic CRUD
const TABLES = new Set([
  'users', 'schools', 'school_claims', 'school_join_applications', 'clubs',
  'club_memberships', 'club_posts', 'classrooms', 'enrollments', 'lessons',
  'courses', 'course_progress', 'academic_years', 'terms_or_semesters', 'grades',
  'gpa_summaries', 'qa_questions', 'qa_answers', 'reels', 'reel_comments',
  'follows', 'engagement_events', 'long_form_posts', 'post_subscriptions',
  'research_projects', 'research_sources', 'research_outline_items',
  'project_archive_entries', 'tests', 'test_questions', 'test_attempts',
  'answer_verifications', 'competitions', 'competition_entries', 'leaderboards',
  'news_posts', 'events', 'marketplace_items', 'orders', 'library_items',
  'subscriptions', 'ledger_entries', 'creator_scores', 'payouts',
  'teacher_verifications', 'guardian_consents', 'documents', 'admin_audit_log',
  'reports', 'notifications', 'transcripts', 'live_sessions',
  'whiteboard_snapshots',
])

// Helper: run a D1 query and return results as JSON
async function query(db: D1Database, sql: string, params: unknown[] = []): Promise<any> {
  const stmt = db.prepare(sql)
  for (let i = 0; i < params.length; i++) {
    stmt.bind(i + 1, params[i])
  }
  const res = await stmt.all()
  return res.results
}

// Helper: run a D1 query returning first row
async function queryOne(db: D1Database, sql: string, params: unknown[] = []): Promise<any> {
  const stmt = db.prepare(sql)
  for (let i = 0; i < params.length; i++) {
    stmt.bind(i + 1, params[i])
  }
  const res = await stmt.first()
  return res
}

// Helper: run a D1 query returning success
async function run(db: D1Database, sql: string, params: unknown[] = []): Promise<{ success: boolean; meta?: any }> {
  const stmt = db.prepare(sql)
  for (let i = 0; i < params.length; i++) {
    stmt.bind(i + 1, params[i])
  }
  const res = await stmt.run()
  return { success: res.success, meta: res.meta }
}

// Helper: generate a simple ID
function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

function nowIso(): string {
  return new Date().toISOString()
}

// Simple bcrypt-style hash using Web Crypto (SHA-256 with salt)
async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password + 'skuul-salt-v1')
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

async function verifyPassword(password: string, hash: string): Promise<boolean> {
  const computed = await hashPassword(password)
  return computed === hash
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

async function handleAuthRegister(db: D1Database, body: any) {
  const { email, password, displayName, phone } = body
  if (!email || !password || !displayName) {
    return Response.json({ ok: false, error: 'Missing required fields' }, { status: 400 })
  }
  if (password.length < 8) {
    return Response.json({ ok: false, error: 'Password must be at least 8 characters' }, { status: 400 })
  }

  const existing = await queryOne(db, 'SELECT id FROM users WHERE email = ?', [email.toLowerCase()])
  if (existing) {
    return Response.json({ ok: false, error: 'An account with this email already exists' }, { status: 409 })
  }

  const userId = uid('user')
  const passwordHash = await hashPassword(password)
  const code = String(Math.floor(100000 + Math.random() * 900000))
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString()

  await run(db,
    `INSERT INTO users (id, email, email_lower, password_hash, display_name, phone, role,
       education_level, created_at, updated_at, email_verification_code, email_verification_expires,
       email_verified, onboarded, guardian_consent_status, teacher_verification_tier,
       payout_balance_limit_cedis, payout_balance, content_review_priority, locale,
       default_role, roles, metadata, phone_number_verified, active_mfa_type, disabled)
     VALUES (?, ?, ?, ?, ?, ?, 'skuuldent', 'OTHER', ?, ?, ?, ?, 0, 0, 'not_required', 'none',
       0, 0, 'normal', 'en', 'user', '["user"]', '{}', 0, NULL, 0)`,
    [userId, email.toLowerCase(), email.toLowerCase(), passwordHash, displayName.trim(), phone ?? null,
     nowIso(), nowIso(), code, expiresAt]
  )

  // Log verification code (in production, send via email/SMS)
  console.log(`[Skuul D1] Verification code for ${email}: ${code}`)

  return Response.json({ ok: true, data: { userId, emailVerified: false } })
}

async function handleAuthLogin(db: D1Database, body: any, cookies: string) {
  const { email, password } = body
  if (!email || !password) {
    return Response.json({ ok: false, error: 'Missing credentials' }, { status: 400 })
  }

  const user = await queryOne(db, 'SELECT * FROM users WHERE email_lower = ?', [email.toLowerCase()])
  if (!user) {
    return Response.json({ ok: false, error: 'Incorrect email or password' }, { status: 401 })
  }

  if (!(await verifyPassword(password, user.password_hash))) {
    return Response.json({ ok: false, error: 'Incorrect email or password' }, { status: 401 })
  }

  if (user.disabled) {
    return Response.json({ ok: false, error: 'This account is suspended. Contact support.' }, { status: 403 })
  }

  if (!user.email_verified) {
    return Response.json({ ok: false, error: 'Please verify your email first' }, { status: 403 })
  }

  const sessionId = uid('sess')
  await run(db,
    `INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
    [sessionId, user.id, nowIso(), new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()]
  )

  const userObj: any = {
    id: user.id, email: user.email, phone: user.phone, displayName: user.display_name,
    role: user.role, createdAt: user.created_at, updatedAt: user.updated_at,
    educationLevel: user.education_level, schoolId: user.school_id, schoolName: user.school_name,
    program: user.program, dob: user.dob, requiresGuardian: Boolean(user.requires_guardian),
    guardian: user.guardian ? JSON.parse(user.guardian) : undefined,
    guardianConsentStatus: user.guardian_consent_status,
    teacherVerificationTier: user.teacher_verification_tier,
    teacherVerificationReason: user.teacher_verification_reason,
    payoutBalanceLimitCedis: user.payout_balance_limit_cedis, payoutBalance: user.payout_balance,
    contentReviewPriority: user.content_review_priority, avatarUrl: user.avatar_url,
    bio: user.bio, onboarded: Boolean(user.onboarded), emailVerified: Boolean(user.email_verified),
    subscribed: Boolean(user.subscribed), locale: user.locale, isAnonymous: Boolean(user.is_anonymous),
    defaultRole: user.default_role, roles: JSON.parse(user.roles || '[]'),
    metadata: JSON.parse(user.metadata || '{}'), phoneNumber: user.phone_number,
    phoneNumberVerified: Boolean(user.phone_number_verified), activeMfaType: user.active_mfa_type,
    disabled: Boolean(user.disabled), lastSeen: user.last_seen,
  }

  return Response.json({
    ok: true,
    data: { authUserId: user.id, user: userObj },
    headers: { 'Set-Cookie': `skuul_session=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}` },
  } as any)
}

async function handleAuthSession(db: D1Database, cookieHeader: string | null) {
  const sessionId = cookieHeader?.match(/skuul_session=([^;]+)/)?.[1]
  if (!sessionId) {
    return Response.json({ ok: false, error: 'No active session' }, { status: 401 })
  }

  const session = await queryOne(db, 'SELECT * FROM sessions WHERE id = ? AND expires_at > ?', [sessionId, nowIso()])
  if (!session) {
    return Response.json({ ok: false, error: 'Session expired' }, { status: 401 })
  }

  const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [session.user_id])
  if (!user) {
    return Response.json({ ok: false, error: 'User not found' }, { status: 404 })
  }

  const userObj: any = {
    id: user.id, email: user.email, phone: user.phone, displayName: user.display_name,
    role: user.role, createdAt: user.created_at, updatedAt: user.updated_at,
    educationLevel: user.education_level, schoolId: user.school_id, schoolName: user.school_name,
    program: user.program, dob: user.dob, requiresGuardian: Boolean(user.requires_guardian),
    guardian: user.guardian ? JSON.parse(user.guardian) : undefined,
    guardianConsentStatus: user.guardian_consent_status,
    teacherVerificationTier: user.teacher_verification_tier,
    teacherVerificationReason: user.teacher_verification_reason,
    payoutBalanceLimitCedis: user.payout_balance_limit_cedis, payoutBalance: user.payout_balance,
    contentReviewPriority: user.content_review_priority, avatarUrl: user.avatar_url,
    bio: user.bio, onboarded: Boolean(user.onboarded), emailVerified: Boolean(user.email_verified),
    subscribed: Boolean(user.subscribed), locale: user.locale, isAnonymous: Boolean(user.is_anonymous),
    defaultRole: user.default_role, roles: JSON.parse(user.roles || '[]'),
    metadata: JSON.parse(user.metadata || '{}'), phoneNumber: user.phone_number,
    phoneNumberVerified: Boolean(user.phone_number_verified), activeMfaType: user.active_mfa_type,
    disabled: Boolean(user.disabled), lastSeen: user.last_seen,
  }

  return Response.json({ ok: true, data: { authUserId: user.id, user: userObj } })
}

async function handleAuthLogout(db: D1Database, cookieHeader: string | null) {
  const sessionId = cookieHeader?.match(/skuul_session=([^;]+)/)?.[1]
  if (sessionId) {
    await run(db, 'DELETE FROM sessions WHERE id = ?', [sessionId])
  }
  return Response.json({ ok: true, data: { ok: true }, headers: { 'Set-Cookie': 'skuul_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' } } as any)
}

async function handleAuthVerifyEmail(db: D1Database, body: any) {
  const { userId, code } = body
  const entry = await queryOne(db, 'SELECT * FROM email_verification_codes WHERE user_id = ?', [userId])
  if (!entry) {
    return Response.json({ ok: false, error: 'No verification pending' }, { status: 400 })
  }
  if (new Date(entry.expires_at) < new Date()) {
    return Response.json({ ok: false, error: 'Code expired — request a new one' }, { status: 400 })
  }
  if (entry.code !== code.trim()) {
    return Response.json({ ok: false, error: 'Incorrect code' }, { status: 400 })
  }

  await run(db, 'UPDATE users SET email_verified = 1, email_verification_code = NULL WHERE id = ?', [userId])
  await run(db, 'DELETE FROM email_verification_codes WHERE user_id = ?', [userId])

  return Response.json({ ok: true, data: { ok: true } })
}

async function handleAuthResendVerification(db: D1Database, body: any) {
  const { userId } = body
  const code = String(Math.floor(100000 + Math.random() * 900000))
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString()

  await run(db,
    `INSERT OR REPLACE INTO email_verification_codes (user_id, code, expires_at) VALUES (?, ?, ?)`,
    [userId, code, expiresAt]
  )
  console.log(`[Skuul D1] New verification code for user ${userId}: ${code}`)

  return Response.json({ ok: true, data: { ok: true } })
}

async function handleAuthPasswordResetRequest(db: D1Database, body: any) {
  const { email } = body
  const user = await queryOne(db, 'SELECT id FROM users WHERE email_lower = ?', [email.toLowerCase()])
  if (user) {
    const token = uid('rt')
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString()
    await run(db, 'INSERT INTO password_reset_tokens (token, user_id, expires_at) VALUES (?, ?, ?)', [token, user.id, expiresAt])
    console.log(`[Skuul D1] Reset token for ${email}: ${token}`)
  }
  return Response.json({ ok: true, data: { ok: true } })
}

async function handleAuthPasswordResetConfirm(db: D1Database, body: any) {
  const { email, token, newPassword } = body
  if (newPassword.length < 8) {
    return Response.json({ ok: false, error: 'Password must be at least 8 characters' }, { status: 400 })
  }

  const entry = await queryOne(db, 'SELECT * FROM password_reset_tokens WHERE token = ? AND expires_at > ?', [token, nowIso()])
  if (!entry) {
    return Response.json({ ok: false, error: 'Invalid or expired token' }, { status: 400 })
  }

  const user = await queryOne(db, 'SELECT * FROM users WHERE id = ? AND email_lower = ?', [entry.user_id, email.toLowerCase()])
  if (!user) {
    return Response.json({ ok: false, error: 'Email does not match' }, { status: 400 })
  }

  const passwordHash = await hashPassword(newPassword)
  await run(db, 'UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, user.id])
  await run(db, 'DELETE FROM password_reset_tokens WHERE token = ?', [token])

  return Response.json({ ok: true, data: { ok: true } })
}

// ---------------------------------------------------------------------------
// Generic CRUD
// ---------------------------------------------------------------------------

function toSnakeCase(obj: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {}
  for (const [k, v] of Object.entries(obj)) {
    const snake = k.replace(/[A-Z]/g, m => '_' + m.toLowerCase())
    result[snake] = v
  }
  return result
}

function toCamelCase(obj: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {}
  for (const [k, v] of Object.entries(obj)) {
    const camel = k.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
    result[camel] = v
  }
  return result
}

async function handleList(db: D1Database, table: string, queryParams: URLSearchParams) {
  const userId = queryParams.get('userId')
  const schoolId = queryParams.get('schoolId')
  const status = queryParams.get('status')
  const limit = parseInt(queryParams.get('limit') ?? '50')
  const offset = parseInt(queryParams.get('offset') ?? '0')

  let sql = `SELECT * FROM ${table}`
  const params: unknown[] = []
  const conditions: string[] = []

  if (userId) { conditions.push(`user_id = ?`); params.push(userId) }
  if (schoolId) { conditions.push(`school_id = ?`); params.push(schoolId) }
  if (status) { conditions.push(`status = ?`); params.push(status) }

  if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ')
  sql += ` LIMIT ? OFFSET ?`
  params.push(limit, offset)

  const results = await query(db, sql, params)
  return Response.json({ ok: true, data: results.map(toCamelCase) })
}

async function handleGet(db: D1Database, table: string, id: string) {
  const row = await queryOne(db, `SELECT * FROM ${table} WHERE id = ?`, [id])
  if (!row) return Response.json({ ok: false, error: 'Not found' }, { status: 404 })
  return Response.json({ ok: true, data: toCamelCase(row) })
}

async function handleCreate(db: D1Database, table: string, body: any) {
  const id = uid(table.slice(0, 3))
  const snake = toSnakeCase(body)
  const columns = Object.keys(snake)
  const values = Object.values(snake)
  const placeholders = columns.map((_, i) => `?`).join(', ')
  const idColumn = columns.includes('id') ? '' : ', id'
  const idValue = columns.includes('id') ? '' : `, '${id}'`

  // Always set created_at and updated_at if columns exist
  const now = nowIso()
  if (!columns.includes('created_at')) {
    columns.push('created_at')
    values.push(now)
  }
  if (!columns.includes('updated_at')) {
    columns.push('updated_at')
    values.push(now)
  }

  const colsStr = columns.join(', ')
  const placeholdersStr = columns.map(() => '?').join(', ')

  await run(db, `INSERT INTO ${table} (${colsStr}) VALUES (${placeholdersStr})`, values)
  const created = await queryOne(db, `SELECT * FROM ${table} WHERE id = ?`, [columns.includes('id') ? values[columns.indexOf('id')] : id])
  return Response.json({ ok: true, data: toCamelCase(created) }, { status: 201 })
}

async function handleUpdate(db: D1Database, table: string, id: string, body: any) {
  const snake = toSnakeCase(body)
  const setClause = Object.keys(snake).map((k, i) => `${k} = $${i + 1}`).join(', ')
  const values = Object.values(snake)
  values.push(nowIso())
  setClause += ', updated_at = $' + (values.length)

  // Rebuild with proper positional params
  const keys = Object.keys(snake)
  const params: unknown[] = []
  let setParts: string[] = []
  keys.forEach((k, i) => { params.push(snake[k]); setParts.push(`${k} = ?`) })
  params.push(nowIso(), id)
  setParts.push('updated_at = ?')

  await run(db, `UPDATE ${table} SET ${setParts.join(', ')} WHERE id = ?`, params)
  const updated = await queryOne(db, `SELECT * FROM ${table} WHERE id = ?`, [id])
  if (!updated) return Response.json({ ok: false, error: 'Not found' }, { status: 404 })
  return Response.json({ ok: true, data: toCamelCase(updated) })
}

async function handleDelete(db: D1Database, table: string, id: string) {
  const res = await run(db, `DELETE FROM ${table} WHERE id = ?`, [id])
  return Response.json({ ok: true, data: { ok: res.success } })
}

// ---------------------------------------------------------------------------
// Special endpoints
// ---------------------------------------------------------------------------

async function handleUsersEducationProfile(db: D1Database, userId: string, body: any) {
  const { educationLevel, schoolId, schoolName, program, dob, guardian } = body
  let requiresGuardian = false
  let guardianConsentStatus: string = 'not_required'

  if (dob) {
    const age = (Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 3600000)
    if (age < 18) {
      requiresGuardian = true
      guardianConsentStatus = 'pending'
    }
  }

  const onboarded = !requiresGuardian
  const patch: Record<string, unknown> = {
    education_level: educationLevel,
    school_id: schoolId ?? null,
    school_name: schoolName ?? null,
    program: program ?? null,
    dob: dob ?? null,
    requires_guardian: requiresGuardian ? 1 : 0,
    guardian_consent_status: guardianConsentStatus,
    onboarded: onboarded ? 1 : 0,
    updated_at: nowIso(),
  }

  if (guardian) patch.guardian = JSON.stringify(guardian)

  const keys = Object.keys(patch)
  const params: unknown[] = []
  const setParts: string[] = []
  keys.forEach((k, i) => { params.push(patch[k]); setParts.push(`${k} = ?`) })
  params.push(userId)

  await run(db, `UPDATE users SET ${setParts.join(', ')} WHERE id = ?`, params)

  const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [userId])
  if (!user) return Response.json({ ok: false, error: 'Account not found' }, { status: 404 })

  const userObj: any = toCamelCase(user)
  userObj.guardian = user.guardian ? JSON.parse(user.guardian) : undefined

  return Response.json({ ok: true, data: userObj })
}

async function handleUsersTeacherVerification(db: D1Database, userId: string, body: any) {
  const { statement, schoolId } = body
  await run(db,
    `UPDATE users SET teacher_verification_tier = 'self_attested', teacher_verification_reason = ?,
       role = 'teacher', onboarded = 1, updated_at = ? WHERE id = ?`,
    [statement, nowIso(), userId]
  )
  await run(db,
    `INSERT INTO teacher_verifications (id, user_id, tier, statement, school_id, status, created_at)
     VALUES (?, ?, 'self_attested', ?, ?, 'approved', ?)`,
    [uid('tv'), userId, statement, schoolId ?? null, nowIso()]
  )

  const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [userId])
  const userObj: any = toCamelCase(user)
  return Response.json({ ok: true, data: userObj })
}

async function handleUsersGuardianConsent(db: D1Database, userId: string, body: any) {
  const { guardianName, guardianPhone } = body
  await run(db,
    `UPDATE users SET guardian = ?, guardian_consent_status = 'pending', updated_at = ? WHERE id = ?`,
    [JSON.stringify({ name: guardianName, phone: guardianPhone }), nowIso(), userId]
  )
  await run(db,
    `INSERT INTO guardian_consents (id, user_id, guardian_name, guardian_phone, status, created_at)
     VALUES (?, ?, ?, ?, 'pending', ?)`,
    [uid('gc'), userId, guardianName, guardianPhone, nowIso()]
  )

  const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [userId])
  return Response.json({ ok: true, data: toCamelCase(user) })
}

// ---------------------------------------------------------------------------
// Main request handler
// ---------------------------------------------------------------------------

export async function onRequest(context: APIContext): Promise<Response> {
  const { request, env, params } = context
  const db: D1Database = env.DB as any
  const url = new URL(request.url)
  const path = url.pathname
  const method = request.method
  const cookieHeader = request.headers.get('cookie')

  // CORS preflight
  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization, Cookie',
        'Access-Control-Allow-Credentials': 'true',
      },
    })
  }

  // CORS headers
  const corsHeaders: Record<string, string> = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Credentials': 'true',
  }

  const segments = path.slice('/api/'.length).split('/').filter(Boolean)
  const [resource, id, subresource] = segments

  // ================= AUTH =================
  if (resource === 'auth') {
    let body: any = null
    if (method !== 'GET') {
      try { body = await request.json() } catch { body = {} }
    }

    if (subresource === 'register' && method === 'POST') {
      const res = await handleAuthRegister(db, body)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (subresource === 'login' && method === 'POST') {
      const res = await handleAuthLogin(db, body, cookieHeader)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (subresource === 'session' && method === 'GET') {
      const res = await handleAuthSession(db, cookieHeader)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (subresource === 'logout' && method === 'POST') {
      const res = await handleAuthLogout(db, cookieHeader)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (subresource === 'verify-email' && method === 'POST') {
      const res = await handleAuthVerifyEmail(db, body)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (subresource === 'verify-email' && subresource === 'resend' && method === 'POST') {
      const res = await handleAuthResendVerification(db, body)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (path === '/api/auth/password-reset/request' && method === 'POST') {
      const res = await handleAuthPasswordResetRequest(db, body)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (path === '/api/auth/password-reset/confirm' && method === 'POST') {
      const res = await handleAuthPasswordResetConfirm(db, body)
      Object.assign(res.headers, corsHeaders)
      return res
    }

    return Response.json({ ok: false, error: 'Auth endpoint not found' }, { status: 404, headers: corsHeaders })
  }

  // ================= ADMIN =================
  if (resource === 'admin') {
    let body: any = null
    if (method !== 'GET') {
      try { body = await request.json() } catch { body = {} }
    }

    if (subresource === 'login' && method === 'POST') {
      const { username, password } = body
      const admin = await queryOne(db, 'SELECT * FROM admin_credentials WHERE username = ?', [username])
      if (!admin || !(await verifyPassword(password, admin.password_hash))) {
        return Response.json({ ok: false, error: 'Invalid admin credentials' }, { status: 401, headers: corsHeaders })
      }
      const sessionId = uid('adminsess')
      await run(db, 'DELETE FROM admin_sessions WHERE username = ?', [username])
      await run(db, 'INSERT INTO admin_sessions (id, username, logged_in_at) VALUES (?, ?, ?)', [sessionId, username, nowIso()])
      const res = Response.json({
        ok: true,
        data: { ok: true, session: { username, adminUserId: admin.id, loggedInAt: nowIso() } },
        headers: { 'Set-Cookie': `skuul_admin=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}` },
      } as any)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (subresource === 'logout' && method === 'POST') {
      const res = Response.json({ ok: true, data: { ok: true }, headers: { 'Set-Cookie': 'skuul_admin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' } } as any)
      Object.assign(res.headers, corsHeaders)
      return res
    }

    return Response.json({ ok: false, error: 'Admin endpoint not found' }, { status: 404, headers: corsHeaders })
  }

  // ================= SPECIAL USER ENDPOINTS =================
  if (resource === 'users' && id) {
    let body: any = null
    if (method !== 'GET') {
      try { body = await request.json() } catch { body = {} }
    }

    if (subresource === 'education-profile' && method === 'POST') {
      const res = await handleUsersEducationProfile(db, id, body)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (subresource === 'teacher-verification' && method === 'POST') {
      const res = await handleUsersTeacherVerification(db, id, body)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (subresource === 'guardian-consent' && method === 'POST') {
      const res = await handleUsersGuardianConsent(db, id, body)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (subresource === 'payout-limit' && method === 'POST') {
      const { limitCedis, actorId } = body
      await run(db, 'UPDATE users SET payout_balance_limit_cedis = ?, updated_at = ? WHERE id = ?', [limitCedis, nowIso(), id])
      const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [id])
      const res = Response.json({ ok: true, data: toCamelCase(user) } as any)
      Object.assign(res.headers, corsHeaders)
      return res
    }
  }

  // ================= GENERIC CRUD =================
  if (resource && TABLES.has(resource)) {
    let body: any = null
    if (method !== 'GET') {
      try { body = await request.json() } catch { body = {} }
    }

    if (method === 'GET' && !id) {
      const res = await handleList(db, resource, url.searchParams)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (method === 'GET' && id && !subresource) {
      const res = await handleGet(db, resource, id)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (method === 'POST' && !id) {
      const res = await handleCreate(db, resource, body)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (method === 'PATCH' && id && !subresource) {
      const res = await handleUpdate(db, resource, id, body)
      Object.assign(res.headers, corsHeaders)
      return res
    }
    if (method === 'DELETE' && id && !subresource) {
      const res = await handleDelete(db, resource, id)
      Object.assign(res.headers, corsHeaders)
      return res
    }
  }

  return Response.json({ ok: false, error: 'Endpoint not found' }, { status: 404, headers: corsHeaders })
}
