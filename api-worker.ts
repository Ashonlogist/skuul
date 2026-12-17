// ---------------------------------------------------------------------------
// Skuul Worker API — Cloudflare Worker with D1 database binding.
//
// Handles all /api/* routes for the Skuul frontend.
// Bindings: DB (D1 database: skuul-db)
// ---------------------------------------------------------------------------

interface Env {
  DB: any
}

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

function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

function nowIso(): string {
  return new Date().toISOString()
}

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password + 'skuul-salt-v1')
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return (await hashPassword(password)) === hash
}

function toCamelCase(obj: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {}
  for (const [k, v] of Object.entries(obj)) {
    const camel = k.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
    result[camel] = v
  }
  return result
}

function toSnakeCase(obj: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {}
  for (const [k, v] of Object.entries(obj)) {
    const snake = k.replace(/[A-Z]/g, m => '_' + m.toLowerCase())
    result[snake] = v
  }
  return result
}

async function query(db: any, sql: string, params: unknown[] = []): Promise<any[]> {
  const stmt = db.prepare(sql)
  for (let i = 0; i < params.length; i++) stmt.bind(i + 1, params[i])
  const res = await stmt.all()
  return res.results ?? []
}

async function queryOne(db: any, sql: string, params: unknown[] = []): Promise<any> {
  const stmt = db.prepare(sql)
  for (let i = 0; i < params.length; i++) stmt.bind(i + 1, params[i])
  return stmt.first()
}

async function run(db: any, sql: string, params: unknown[] = []): Promise<boolean> {
  const stmt = db.prepare(sql)
  for (let i = 0; i < params.length; i++) stmt.bind(i + 1, params[i])
  const res = await stmt.run()
  return res.success
}

function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Credentials': 'true',
      'Content-Type': 'application/json',
      ...extraHeaders,
    },
  })
}

function corsPreflight(): Response {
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

// ---------------------------------------------------------------------------
// Auth handlers
// ---------------------------------------------------------------------------

async function handleAuthRegister(db: any, body: any): Promise<Response> {
  const { email, password, displayName, phone } = body
  if (!email || !password || !displayName) return json({ ok: false, error: 'Missing required fields' }, 400)
  if (password.length < 8) return json({ ok: false, error: 'Password must be at least 8 characters' }, 400)

  const existing = await queryOne(db, 'SELECT id FROM users WHERE email_lower = ?', [email.toLowerCase()])
  if (existing) return json({ ok: false, error: 'An account with this email already exists' }, 409)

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

  console.log(`[Skuul D1] Verification code for ${email}: ${code}`)

  return json({ ok: true, data: { userId, emailVerified: false } })
}

async function handleAuthLogin(db: any, body: any): Promise<Response> {
  const { email, password } = body
  if (!email || !password) return json({ ok: false, error: 'Missing credentials' }, 400)

  const user = await queryOne(db, 'SELECT * FROM users WHERE email_lower = ?', [email.toLowerCase()])
  if (!user) return json({ ok: false, error: 'Incorrect email or password' }, 401)
  if (!(await verifyPassword(password, user.password_hash))) {
    return json({ ok: false, error: 'Incorrect email or password' }, 401)
  }
  if (user.disabled) return json({ ok: false, error: 'This account is suspended. Contact support.' }, 403)
  if (!user.email_verified) return json({ ok: false, error: 'Please verify your email first' }, 403)

  const sessionId = uid('sess')
  await run(db,
    `INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
    [sessionId, user.id, nowIso(), new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()]
  )

  const userObj: any = toCamelCase(user)
  userObj.guardian = user.guardian ? JSON.parse(user.guardian) : undefined
  userObj.roles = JSON.parse(user.roles || '[]')
  userObj.metadata = JSON.parse(user.metadata || '{}')

  return json({
    ok: true,
    data: { authUserId: user.id, user: userObj },
  }, 200, { 'Set-Cookie': `skuul_session=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}` })
}

async function handleAuthSession(db: any, cookieHeader: string | null): Promise<Response> {
  const sessionId = cookieHeader?.match(/skuul_session=([^;]+)/)?.[1]
  if (!sessionId) return json({ ok: false, error: 'No active session' }, 401)

  const session = await queryOne(db, 'SELECT * FROM sessions WHERE id = ? AND expires_at > ?', [sessionId, nowIso()])
  if (!session) return json({ ok: false, error: 'Session expired' }, 401)

  const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [session.user_id])
  if (!user) return json({ ok: false, error: 'User not found' }, 404)

  const userObj: any = toCamelCase(user)
  userObj.guardian = user.guardian ? JSON.parse(user.guardian) : undefined
  userObj.roles = JSON.parse(user.roles || '[]')
  userObj.metadata = JSON.parse(user.metadata || '{}')

  return json({ ok: true, data: { authUserId: user.id, user: userObj } })
}

async function handleAuthLogout(cookieHeader: string | null): Promise<Response> {
  return json({ ok: true, data: { ok: true } }, 200, { 'Set-Cookie': 'skuul_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' })
}

async function handleAuthVerifyEmail(db: any, body: any): Promise<Response> {
  const { userId, code } = body
  const entry = await queryOne(db, 'SELECT * FROM email_verification_codes WHERE user_id = ?', [userId])
  if (!entry) return json({ ok: false, error: 'No verification pending' }, 400)
  if (new Date(entry.expires_at) < new Date()) return json({ ok: false, error: 'Code expired — request a new one' }, 400)
  if (entry.code !== code.trim()) return json({ ok: false, error: 'Incorrect code' }, 400)

  await run(db, 'UPDATE users SET email_verified = 1, email_verification_code = NULL WHERE id = ?', [userId])
  await run(db, 'DELETE FROM email_verification_codes WHERE user_id = ?', [userId])

  return json({ ok: true, data: { ok: true } })
}

async function handleAuthResendVerification(db: any, body: any): Promise<Response> {
  const { userId } = body
  const code = String(Math.floor(100000 + Math.random() * 900000))
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString()
  await run(db, 'INSERT OR REPLACE INTO email_verification_codes (user_id, code, expires_at) VALUES (?, ?, ?)', [userId, code, expiresAt])
  console.log(`[Skuul D1] New verification code for user ${userId}: ${code}`)
  return json({ ok: true, data: { ok: true } })
}

async function handleAuthPasswordResetRequest(db: any, body: any): Promise<Response> {
  const { email } = body
  const user = await queryOne(db, 'SELECT id FROM users WHERE email_lower = ?', [email.toLowerCase()])
  if (user) {
    const token = uid('rt')
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString()
    await run(db, 'INSERT INTO password_reset_tokens (token, user_id, expires_at) VALUES (?, ?, ?)', [token, user.id, expiresAt])
    console.log(`[Skuul D1] Reset token for ${email}: ${token}`)
  }
  return json({ ok: true, data: { ok: true } })
}

async function handleAuthPasswordResetConfirm(db: any, body: any): Promise<Response> {
  const { email, token, newPassword } = body
  if (newPassword.length < 8) return json({ ok: false, error: 'Password must be at least 8 characters' }, 400)

  const entry = await queryOne(db, 'SELECT * FROM password_reset_tokens WHERE token = ? AND expires_at > ?', [token, nowIso()])
  if (!entry) return json({ ok: false, error: 'Invalid or expired token' }, 400)

  const user = await queryOne(db, 'SELECT * FROM users WHERE id = ? AND email_lower = ?', [entry.user_id, email.toLowerCase()])
  if (!user) return json({ ok: false, error: 'Email does not match' }, 400)

  const passwordHash = await hashPassword(newPassword)
  await run(db, 'UPDATE users SET password_hash = ? WHERE id = ?', [passwordHash, user.id])
  await run(db, 'DELETE FROM password_reset_tokens WHERE token = ?', [token])

  return json({ ok: true, data: { ok: true } })
}

// ---------------------------------------------------------------------------
// Generic CRUD
// ---------------------------------------------------------------------------

async function handleList(db: any, table: string, searchParams: URLSearchParams): Promise<Response> {
  const userId = searchParams.get('userId')
  const schoolId = searchParams.get('schoolId')
  const status = searchParams.get('status')
  const limit = parseInt(searchParams.get('limit') ?? '50')
  const offset = parseInt(searchParams.get('offset') ?? '0')

  let sql = `SELECT * FROM ${table}`
  const params: unknown[] = []
  const conditions: string[] = []

  if (userId) { conditions.push('user_id = ?'); params.push(userId) }
  if (schoolId) { conditions.push('school_id = ?'); params.push(schoolId) }
  if (status) { conditions.push('status = ?'); params.push(status) }

  if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ')
  sql += ' LIMIT ? OFFSET ?'
  params.push(limit, offset)

  const results = await query(db, sql, params)
  return json({ ok: true, data: results.map(toCamelCase) })
}

async function handleGet(db: any, table: string, id: string): Promise<Response> {
  const row = await queryOne(db, `SELECT * FROM ${table} WHERE id = ?`, [id])
  if (!row) return json({ ok: false, error: 'Not found' }, 404)
  return json({ ok: true, data: toCamelCase(row) })
}

async function handleCreate(db: any, table: string, body: any): Promise<Response> {
  const id = uid(table.slice(0, 3))
  const snake = toSnakeCase(body)
  if (!snake.id) snake.id = id
  const columns = Object.keys(snake)
  const values = Object.values(snake)

  const now = nowIso()
  if (!columns.includes('created_at')) { columns.push('created_at'); values.push(now) }
  if (!columns.includes('updated_at')) { columns.push('updated_at'); values.push(now) }

  const colsStr = columns.join(', ')
  const placeholders = columns.map(() => '?').join(', ')
  await run(db, `INSERT INTO ${table} (${colsStr}) VALUES (${placeholders})`, values)

  const createdId = snake.id
  const created = await queryOne(db, `SELECT * FROM ${table} WHERE id = ?`, [createdId])
  return json({ ok: true, data: toCamelCase(created) }, 201)
}

async function handleUpdate(db: any, table: string, id: string, body: any): Promise<Response> {
  const snake = toSnakeCase(body)
  const keys = Object.keys(snake)
  const params: unknown[] = []
  const setParts: string[] = []
  keys.forEach((k) => { params.push(snake[k]); setParts.push(`${k} = ?`) })
  params.push(nowIso(), id)
  setParts.push('updated_at = ?')

  await run(db, `UPDATE ${table} SET ${setParts.join(', ')} WHERE id = ?`, params)
  const updated = await queryOne(db, `SELECT * FROM ${table} WHERE id = ?`, [id])
  if (!updated) return json({ ok: false, error: 'Not found' }, 404)
  return json({ ok: true, data: toCamelCase(updated) })
}

async function handleDelete(db: any, table: string, id: string): Promise<Response> {
  const success = await run(db, `DELETE FROM ${table} WHERE id = ?`, [id])
  return json({ ok: true, data: { ok: success } })
}

// ---------------------------------------------------------------------------
// Special user endpoints
// ---------------------------------------------------------------------------

async function handleUsersEducationProfile(db: any, userId: string, body: any): Promise<Response> {
  const { educationLevel, schoolId, schoolName, program, dob, guardian } = body
  let requiresGuardian = false
  let guardianConsentStatus = 'not_required'

  if (dob) {
    const age = (Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 3600000)
    if (age < 18) { requiresGuardian = true; guardianConsentStatus = 'pending' }
  }

  const onboarded = !requiresGuardian
  const patch: Record<string, unknown> = {
    education_level: educationLevel, school_id: schoolId ?? null, school_name: schoolName ?? null,
    program: program ?? null, dob: dob ?? null, requires_guardian: requiresGuardian ? 1 : 0,
    guardian_consent_status: guardianConsentStatus, onboarded: onboarded ? 1 : 0, updated_at: nowIso(),
  }
  if (guardian) patch.guardian = JSON.stringify(guardian)

  const keys = Object.keys(patch)
  const params: unknown[] = []
  const setParts: string[] = []
  keys.forEach((k) => { params.push(patch[k]); setParts.push(`${k} = ?`) })
  params.push(userId)

  await run(db, `UPDATE users SET ${setParts.join(', ')} WHERE id = ?`, params)
  const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [userId])
  if (!user) return json({ ok: false, error: 'Account not found' }, 404)

  const userObj: any = toCamelCase(user)
  userObj.guardian = user.guardian ? JSON.parse(user.guardian) : undefined
  return json({ ok: true, data: userObj })
}

async function handleUsersTeacherVerification(db: any, userId: string, body: any): Promise<Response> {
  const { statement, schoolId } = body
  await run(db, `UPDATE users SET teacher_verification_tier = 'self_attested', teacher_verification_reason = ?,
     role = 'teacher', onboarded = 1, updated_at = ? WHERE id = ?`, [statement, nowIso(), userId])
  await run(db, `INSERT INTO teacher_verifications (id, user_id, tier, statement, school_id, status, created_at)
     VALUES (?, ?, 'self_attested', ?, ?, 'approved', ?)`, [uid('tv'), userId, statement, schoolId ?? null, nowIso()])
  const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [userId])
  const userObj: any = toCamelCase(user)
  return json({ ok: true, data: userObj })
}

async function handleUsersGuardianConsent(db: any, userId: string, body: any): Promise<Response> {
  const { guardianName, guardianPhone } = body
  await run(db, `UPDATE users SET guardian = ?, guardian_consent_status = 'pending', updated_at = ? WHERE id = ?`,
    [JSON.stringify({ name: guardianName, phone: guardianPhone }), nowIso(), userId])
  await run(db, `INSERT INTO guardian_consents (id, user_id, guardian_name, guardian_phone, status, created_at)
     VALUES (?, ?, ?, ?, 'pending', ?)`, [uid('gc'), userId, guardianName, guardianPhone, nowIso()])
  const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [userId])
  return json({ ok: true, data: toCamelCase(user) })
}

// ---------------------------------------------------------------------------
// Admin handlers
// ---------------------------------------------------------------------------

async function handleAdminLogin(db: any, body: any): Promise<Response> {
  const { username, password } = body
  const admin = await queryOne(db, 'SELECT * FROM admin_credentials WHERE username = ?', [username])
  if (!admin || !(await verifyPassword(password, admin.password_hash))) {
    return json({ ok: false, error: 'Invalid admin credentials' }, 401)
  }
  const sessionId = uid('adminsess')
  await run(db, 'DELETE FROM admin_sessions WHERE username = ?', [username])
  await run(db, 'INSERT INTO admin_sessions (id, username, logged_in_at) VALUES (?, ?, ?)', [sessionId, username, nowIso()])
  return json({
    ok: true,
    data: { username, adminUserId: admin.id, loggedInAt: nowIso() },
  }, 200, { 'Set-Cookie': `skuul_admin=${sessionId}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${7 * 24 * 60 * 60}` })
}

async function handleAdminLogout(): Promise<Response> {
  return json({ ok: true, data: { ok: true } }, 200, { 'Set-Cookie': 'skuul_admin=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' })
}

// ---------------------------------------------------------------------------
// Main request handler
// ---------------------------------------------------------------------------

async function handleRequest(request: Request, env: Env): Promise<Response> {
  const db: any = env.DB
    const url = new URL(request.url)
    const path = url.pathname
    const method = request.method
    const cookieHeader = request.headers.get('cookie')

    // CORS preflight
    if (method === 'OPTIONS') return corsPreflight()

    // Only handle /api/* routes
    if (!path.startsWith('/api/')) {
      return new Response('Not found', { status: 404 })
    }

    let body: any = null
    if (method !== 'GET') {
      try { body = await request.json() } catch { body = {} }
    }

    const segments = path.slice('/api/'.length).split('/').filter(Boolean)
    const [resource, id, subresource] = segments

    // ================= AUTH =================
    if (resource === 'auth') {
      // Single segment: /api/auth/register, /api/auth/login, etc.
      if (!subresource) {
        if (id === 'register' && method === 'POST') return handleAuthRegister(db, body)
        if (id === 'login' && method === 'POST') return handleAuthLogin(db, body)
        if (id === 'session' && method === 'GET') return handleAuthSession(db, cookieHeader)
        if (id === 'logout' && method === 'POST') return handleAuthLogout(cookieHeader)
        if (id === 'verify-email' && method === 'POST') return handleAuthVerifyEmail(db, body)
      }
      // Two segments: /api/auth/verify-email/resend, /api/auth/password-reset/request, etc.
      if (id === 'verify-email' && subresource === 'resend' && method === 'POST') return handleAuthResendVerification(db, body)
      if (id === 'password-reset' && subresource === 'request' && method === 'POST') return handleAuthPasswordResetRequest(db, body)
      if (id === 'password-reset' && subresource === 'confirm' && method === 'POST') return handleAuthPasswordResetConfirm(db, body)
      return json({ ok: false, error: 'Auth endpoint not found' }, 404)
    }

    // ================= ADMIN =================
    if (resource === 'admin') {
      if (!subresource) {
        if (id === 'login' && method === 'POST') return handleAdminLogin(db, body)
        if (id === 'logout' && method === 'POST') return handleAdminLogout()
      }
      return json({ ok: false, error: 'Admin endpoint not found' }, 404)
    }

    // ================= SPECIAL USER ENDPOINTS =================
    if (resource === 'users' && id) {
      if (subresource === 'education-profile' && method === 'POST') return handleUsersEducationProfile(db, id, body)
      if (subresource === 'teacher-verification' && method === 'POST') return handleUsersTeacherVerification(db, id, body)
      if (subresource === 'guardian-consent' && method === 'POST') return handleUsersGuardianConsent(db, id, body)
      if (subresource === 'payout-limit' && method === 'POST') {
        const { limitCedis, actorId } = body
        await run(db, 'UPDATE users SET payout_balance_limit_cedis = ?, updated_at = ? WHERE id = ?', [limitCedis, nowIso(), id])
        const user = await queryOne(db, 'SELECT * FROM users WHERE id = ?', [id])
        return json({ ok: true, data: toCamelCase(user) })
      }
    }

    // ================= GENERIC CRUD =================
    if (resource && TABLES.has(resource)) {
      if (method === 'GET' && !id) return handleList(db, resource, url.searchParams)
      if (method === 'GET' && id && !subresource) return handleGet(db, resource, id)
      if (method === 'POST' && !id) return handleCreate(db, resource, body)
      if (method === 'PATCH' && id && !subresource) return handleUpdate(db, resource, id, body)
      if (method === 'DELETE' && id && !subresource) return handleDelete(db, resource, id)
    }

    return json({ ok: false, error: 'Endpoint not found' }, 404)
}

export default {
  async fetch(request: Request, env: Env, ctx: any): Promise<Response> {
    try {
      return await handleRequest(request, env)
    } catch (e: any) {
      return Response.json({ ok: false, error: e.message, stack: e.stack?.slice(0, 200) }, 500)
    }
  },
}
