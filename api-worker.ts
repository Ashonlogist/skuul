// ---------------------------------------------------------------------------
// Skuul Worker API — Cloudflare Worker with D1 database binding.
//
// Handles all /api/* routes for the Skuul frontend.
// Bindings: DB (D1 database: skuul-db)
// ---------------------------------------------------------------------------

interface Env {
  DB: any
  RESEND_API_KEY: string
}

function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`
}

function nowIso(): string {
  return new Date().toISOString()
}

function sqlStr(v: any): string {
  if (v === null || v === undefined) return 'NULL'
  if (typeof v === 'boolean') return v ? '1' : '0'
  if (typeof v === 'number') return String(v)
  const s = String(v).replace(/'/g, "''")
  return `'${s}'`
}

async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder()
  const data = encoder.encode(password + 'skuul-salt-v1')
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('')
}

async function query(db: any, sql: string): Promise<any[]> {
  const res = await db.prepare(sql).all()
  return res.results ?? []
}

async function queryOne(db: any, sql: string): Promise<any> {
  return db.prepare(sql).first()
}

async function run(db: any, sql: string): Promise<boolean> {
  const res = await db.prepare(sql).run()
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

function toCamelCase(obj: Record<string, any>): Record<string, any> {
  const result: Record<string, any> = {}
  for (const [k, v] of Object.entries(obj)) {
    const camel = k.replace(/_([a-z])/g, (_, c) => c.toUpperCase())
    result[camel] = v
  }
  return result
}

// ---------------------------------------------------------------------------
// Email (Resend)
// ---------------------------------------------------------------------------

async function sendVerificationEmail(env: Env, to: string, code: string, displayName: string): Promise<void> {
  const apiKey = env.RESEND_API_KEY
  if (!apiKey) {
    console.log('[Skuul D1] RESEND_API_KEY not set — verification code for', to, ':', code)
    return
  }
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Skuul <noreply@ashonlogist.website>',
        to: [to],
        subject: 'Your Skuul verification code',
        html: `
          <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #f7f4ee; border-radius: 12px;">
            <h2 style="color: #1a4f8a; margin: 0 0 16px;">Verify your email</h2>
            <p style="color: #333; margin: 0 0 16px;">Hi ${displayName},</p>
            <p style="color: #333; margin: 0 0 24px;">Use this code to verify your email address on Skuul:</p>
            <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #1a4f8a; background: #fff; padding: 16px; border-radius: 8px; text-align: center; border: 2px dashed #1a4f8a;">${code}</div>
            <p style="color: #666; font-size: 14px; margin: 16px 0 0;">This code expires in 15 minutes. If you didn't sign up for Skuul, you can ignore this email.</p>
          </div>
        `,
      }),
    })
  } catch (e) {
    console.log('[Skuul D1] Failed to send verification email to', to, ':', e.message)
    console.log('[Skuul D1] Verification code for', to, ':', code)
  }
}

async function sendPasswordResetEmail(env: Env, to: string, token: string, displayName: string): Promise<void> {
  const apiKey = env.RESEND_API_KEY
  if (!apiKey) {
    console.log('[Skuul D1] RESEND_API_KEY not set — reset token for', to, ':', token)
    return
  }
  const resetUrl = `https://skuul.ashonlogist.website/reset?token=${encodeURIComponent(token)}&email=${encodeURIComponent(to)}`
  try {
    await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: 'Skuul <noreply@ashonlogist.website>',
        to: [to],
        subject: 'Reset your Skuul password',
        html: `
          <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; background: #f7f4ee; border-radius: 12px;">
            <h2 style="color: #1a4f8a; margin: 0 0 16px;">Reset your password</h2>
            <p style="color: #333; margin: 0 0 16px;">Hi ${displayName},</p>
            <p style="color: #333; margin: 0 0 24px;">Click the button below to reset your Skuul password:</p>
            <a href="${resetUrl}" style="display: inline-block; background: #1a4f8a; color: #fff; text-decoration: none; padding: 12px 24px; border-radius: 6px; font-weight: 600;">Reset password</a>
            <p style="color: #666; font-size: 14px; margin: 16px 0 0;">This link expires in 30 minutes. If you didn't request a password reset, you can ignore this email.</p>
          </div>
        `,
      }),
    })
  } catch (e) {
    console.log('[Skuul D1] Failed to send reset email to', to, ':', e.message)
    console.log('[Skuul D1] Reset token for', to, ':', token)
  }
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

async function handleAuthRegister(db: any, env: Env, body: any): Promise<Response> {
  const { email, password, displayName, phone } = body
  if (!email || !password || !displayName) return json({ ok: false, error: 'Missing required fields' }, 400)
  if (password.length < 8) return json({ ok: false, error: 'Password must be at least 8 characters' }, 400)

  const emailL = email.toLowerCase()
  const existing = await queryOne(db, `SELECT id FROM users WHERE email_lower = ${sqlStr(emailL)}`)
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
     VALUES (${sqlStr(userId)}, ${sqlStr(emailL)}, ${sqlStr(emailL)}, ${sqlStr(passwordHash)}, ${sqlStr(displayName.trim())}, ${sqlStr(phone)},
       'skuuldent', 'OTHER', ${sqlStr(nowIso())}, ${sqlStr(nowIso())}, ${sqlStr(code)}, ${sqlStr(expiresAt)},
       0, 0, 'not_required', 'none', 0, 0, 'normal', 'en', 'user', '["user"]', '{}', 0, NULL, 0)`
  )
  await run(db, `INSERT INTO email_verification_codes (user_id, code, expires_at) VALUES (${sqlStr(userId)}, ${sqlStr(code)}, ${sqlStr(expiresAt)})`)

  await sendVerificationEmail(env, emailL, code, displayName)

  return json({ ok: true, data: { userId, emailVerified: false } })
}

async function handleAuthLogin(db: any, body: any): Promise<Response> {
  const { email, password } = body
  if (!email || !password) return json({ ok: false, error: 'Missing credentials' }, 400)

  const user = await queryOne(db, `SELECT * FROM users WHERE email_lower = ${sqlStr(email.toLowerCase())}`)
  if (!user) return json({ ok: false, error: 'Incorrect email or password' }, 401)

  const ok = await hashPassword(password) === user.password_hash
  if (!ok) return json({ ok: false, error: 'Incorrect email or password' }, 401)
  if (user.disabled) return json({ ok: false, error: 'This account is suspended. Contact support.' }, 403)
  if (!user.email_verified) return json({ ok: false, error: 'Please verify your email first' }, 403)

  const sessionId = uid('sess')
  await run(db,
    `INSERT INTO sessions (id, user_id, created_at, expires_at) VALUES (${sqlStr(sessionId)}, ${sqlStr(user.id)}, ${sqlStr(nowIso())}, ${sqlStr(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString())})`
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

  const session = await queryOne(db, `SELECT * FROM sessions WHERE id = ${sqlStr(sessionId)} AND expires_at > ${sqlStr(nowIso())}`)
  if (!session) return json({ ok: false, error: 'Session expired' }, 401)

  const user = await queryOne(db, `SELECT * FROM users WHERE id = ${sqlStr(session.user_id)}`)
  if (!user) return json({ ok: false, error: 'User not found' }, 404)

  const userObj: any = toCamelCase(user)
  userObj.guardian = user.guardian ? JSON.parse(user.guardian) : undefined
  userObj.roles = JSON.parse(user.roles || '[]')
  userObj.metadata = JSON.parse(user.metadata || '{}')

  return json({ ok: true, data: { authUserId: user.id, user: userObj } })
}

async function handleAuthLogout(): Promise<Response> {
  return json({ ok: true, data: { ok: true } }, 200, { 'Set-Cookie': 'skuul_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0' })
}

async function handleAuthVerifyEmail(db: any, body: any): Promise<Response> {
  const { userId, code } = body
  const entry = await queryOne(db, `SELECT * FROM email_verification_codes WHERE user_id = ${sqlStr(userId)}`)
  if (!entry) return json({ ok: false, error: 'No verification pending' }, 400)
  if (new Date(entry.expires_at) < new Date()) return json({ ok: false, error: 'Code expired — request a new one' }, 400)
  if (entry.code !== code.trim()) return json({ ok: false, error: 'Incorrect code' }, 400)

  await run(db, `UPDATE users SET email_verified = 1, email_verification_code = NULL WHERE id = ${sqlStr(userId)}`)
  await run(db, `DELETE FROM email_verification_codes WHERE user_id = ${sqlStr(userId)}`)

  return json({ ok: true, data: { ok: true } })
}

async function handleAuthResendVerification(db: any, env: Env, body: any): Promise<Response> {
  const { userId } = body
  const user = await queryOne(db, `SELECT email, email_lower, display_name FROM users WHERE id = ${sqlStr(userId)}`)
  if (!user) return json({ ok: false, error: 'User not found' }, 404)
  const code = String(Math.floor(100000 + Math.random() * 900000))
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString()
  await run(db, `INSERT OR REPLACE INTO email_verification_codes (user_id, code, expires_at) VALUES (${sqlStr(userId)}, ${sqlStr(code)}, ${sqlStr(expiresAt)})`)
  await sendVerificationEmail(env, user.email_lower, code, user.display_name)
  return json({ ok: true, data: { ok: true } })
}

async function handleAuthPasswordResetRequest(db: any, env: Env, body: any): Promise<Response> {
  const { email } = body
  const user = await queryOne(db, `SELECT id, email, email_lower, display_name FROM users WHERE email_lower = ${sqlStr(email.toLowerCase())}`)
  if (user) {
    const token = uid('rt')
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString()
    await run(db, `INSERT INTO password_reset_tokens (token, user_id, expires_at) VALUES (${sqlStr(token)}, ${sqlStr(user.id)}, ${sqlStr(expiresAt)})`)
    await sendPasswordResetEmail(env, user.email_lower, token, user.display_name)
  }
  return json({ ok: true, data: { ok: true } })
}

async function handleAuthPasswordResetConfirm(db: any, body: any): Promise<Response> {
  const { email, token, newPassword } = body
  if (newPassword.length < 8) return json({ ok: false, error: 'Password must be at least 8 characters' }, 400)

  const entry = await queryOne(db, `SELECT * FROM password_reset_tokens WHERE token = ${sqlStr(token)} AND expires_at > ${sqlStr(nowIso())}`)
  if (!entry) return json({ ok: false, error: 'Invalid or expired token' }, 400)

  const user = await queryOne(db, `SELECT * FROM users WHERE id = ${sqlStr(entry.user_id)} AND email_lower = ${sqlStr(email.toLowerCase())}`)
  if (!user) return json({ ok: false, error: 'Email does not match' }, 400)

  const passwordHash = await hashPassword(newPassword)
  await run(db, `UPDATE users SET password_hash = ${sqlStr(passwordHash)} WHERE id = ${sqlStr(user.id)}`)
  await run(db, `DELETE FROM password_reset_tokens WHERE token = ${sqlStr(token)}`)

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
  const conditions: string[] = []

  if (userId) conditions.push(`user_id = ${sqlStr(userId)}`)
  if (schoolId) conditions.push(`school_id = ${sqlStr(schoolId)}`)
  if (status) conditions.push(`status = ${sqlStr(status)}`)

  if (conditions.length) sql += ' WHERE ' + conditions.join(' AND ')
  sql += ` LIMIT ${limit} OFFSET ${offset}`

  const results = await query(db, sql)
  return json({ ok: true, data: results.map(toCamelCase) })
}

async function handleGet(db: any, table: string, id: string): Promise<Response> {
  const row = await queryOne(db, `SELECT * FROM ${table} WHERE id = ${sqlStr(id)}`)
  if (!row) return json({ ok: false, error: 'Not found' }, 404)
  return json({ ok: true, data: toCamelCase(row) })
}

async function handleCreate(db: any, table: string, body: any): Promise<Response> {
  const id = uid(table.slice(0, 3))
  const now = nowIso()
  const snake: Record<string, any> = { ...body, id, created_at: now, updated_at: now }
  const columns = Object.keys(snake)
  const values = columns.map(k => sqlStr(snake[k]))
  await run(db, `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${values.join(', ')})`)
  const created = await queryOne(db, `SELECT * FROM ${table} WHERE id = ${sqlStr(id)}`)
  return json({ ok: true, data: toCamelCase(created) }, 201)
}

async function handleUpdate(db: any, table: string, id: string, body: any): Promise<Response> {
  const now = nowIso()
  const snake: Record<string, any> = { ...body, updated_at: now }
  const parts = Object.keys(snake).map(k => `${k} = ${sqlStr(snake[k])}`)
  await run(db, `UPDATE ${table} SET ${parts.join(', ')} WHERE id = ${sqlStr(id)}`)
  const updated = await queryOne(db, `SELECT * FROM ${table} WHERE id = ${sqlStr(id)}`)
  if (!updated) return json({ ok: false, error: 'Not found' }, 404)
  return json({ ok: true, data: toCamelCase(updated) })
}

async function handleDelete(db: any, table: string, id: string): Promise<Response> {
  const success = await run(db, `DELETE FROM ${table} WHERE id = ${sqlStr(id)}`)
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
  const parts: string[] = [
    `education_level = ${sqlStr(educationLevel)}`,
    `school_id = ${sqlStr(schoolId ?? null)}`,
    `school_name = ${sqlStr(schoolName ?? null)}`,
    `program = ${sqlStr(program ?? null)}`,
    `dob = ${sqlStr(dob ?? null)}`,
    `requires_guardian = ${requiresGuardian ? 1 : 0}`,
    `guardian_consent_status = ${sqlStr(guardianConsentStatus)}`,
    `onboarded = ${onboarded ? 1 : 0}`,
    `updated_at = ${sqlStr(nowIso())}`,
  ]
  if (guardian) parts.push(`guardian = ${sqlStr(JSON.stringify(guardian))}`)

  await run(db, `UPDATE users SET ${parts.join(', ')} WHERE id = ${sqlStr(userId)}`)
  const user = await queryOne(db, `SELECT * FROM users WHERE id = ${sqlStr(userId)}`)
  if (!user) return json({ ok: false, error: 'Account not found' }, 404)

  const userObj: any = toCamelCase(user)
  userObj.guardian = user.guardian ? JSON.parse(user.guardian) : undefined
  return json({ ok: true, data: userObj })
}

async function handleUsersTeacherVerification(db: any, userId: string, body: any): Promise<Response> {
  const { statement, schoolId } = body
  await run(db, `UPDATE users SET teacher_verification_tier = 'self_attested', teacher_verification_reason = ${sqlStr(statement)},
     role = 'teacher', onboarded = 1, updated_at = ${sqlStr(nowIso())} WHERE id = ${sqlStr(userId)}`)
  await run(db, `INSERT INTO teacher_verifications (id, user_id, tier, statement, school_id, status, created_at)
     VALUES (${sqlStr(uid('tv'))}, ${sqlStr(userId)}, 'self_attested', ${sqlStr(statement)}, ${sqlStr(schoolId ?? null)}, 'approved', ${sqlStr(nowIso())})`)
  const user = await queryOne(db, `SELECT * FROM users WHERE id = ${sqlStr(userId)}`)
  return json({ ok: true, data: toCamelCase(user) })
}

async function handleUsersGuardianConsent(db: any, userId: string, body: any): Promise<Response> {
  const { guardianName, guardianPhone } = body
  await run(db, `UPDATE users SET guardian = ${sqlStr(JSON.stringify({ name: guardianName, phone: guardianPhone }))}, guardian_consent_status = 'pending', updated_at = ${sqlStr(nowIso())} WHERE id = ${sqlStr(userId)}`)
  await run(db, `INSERT INTO guardian_consents (id, user_id, guardian_name, guardian_phone, status, created_at)
     VALUES (${sqlStr(uid('gc'))}, ${sqlStr(userId)}, ${sqlStr(guardianName)}, ${sqlStr(guardianPhone)}, 'pending', ${sqlStr(nowIso())})`)
  const user = await queryOne(db, `SELECT * FROM users WHERE id = ${sqlStr(userId)}`)
  return json({ ok: true, data: toCamelCase(user) })
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

async function handleAdminLogin(db: any, body: any): Promise<Response> {
  const { username, password } = body
  const admin = await queryOne(db, `SELECT * FROM admin_credentials WHERE username = ${sqlStr(username)}`)
  if (!admin || !(await hashPassword(password) === admin.password_hash)) {
    return json({ ok: false, error: 'Invalid admin credentials' }, 401)
  }
  const sessionId = uid('adminsess')
  await run(db, 'DELETE FROM admin_sessions WHERE username = ' + sqlStr(username))
  await run(db, `INSERT INTO admin_sessions (id, username, logged_in_at) VALUES (${sqlStr(sessionId)}, ${sqlStr(username)}, ${sqlStr(nowIso())})`)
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

  if (method === 'OPTIONS') return corsPreflight()
  if (!path.startsWith('/api/')) return new Response('Not found', { status: 404 })

  let body: any = null
  if (method !== 'GET') {
    try { body = await request.json() } catch { body = {} }
  }

  const segments = path.slice('/api/'.length).split('/').filter(Boolean)
  const [resource, id, subresource] = segments

  // AUTH
  if (resource === 'auth') {
    if (!subresource) {
      if (id === 'register' && method === 'POST') return handleAuthRegister(db, env, body)
      if (id === 'login' && method === 'POST') return handleAuthLogin(db, body)
      if (id === 'session' && method === 'GET') return handleAuthSession(db, cookieHeader)
      if (id === 'logout' && method === 'POST') return handleAuthLogout()
      if (id === 'verify-email' && method === 'POST') return handleAuthVerifyEmail(db, body)
    }
    if (id === 'verify-email' && subresource === 'resend' && method === 'POST') return handleAuthResendVerification(db, env, body)
    if (id === 'password-reset' && subresource === 'request' && method === 'POST') return handleAuthPasswordResetRequest(db, env, body)
    if (id === 'password-reset' && subresource === 'confirm' && method === 'POST') return handleAuthPasswordResetConfirm(db, body)
    return json({ ok: false, error: 'Auth endpoint not found' }, 404)
  }

  // ADMIN
  if (resource === 'admin') {
    if (!subresource) {
      if (id === 'login' && method === 'POST') return handleAdminLogin(db, body)
      if (id === 'logout' && method === 'POST') return handleAdminLogout()
    }
    return json({ ok: false, error: 'Admin endpoint not found' }, 404)
  }

  // SPECIAL USER ENDPOINTS
  if (resource === 'users' && id) {
    if (subresource === 'education-profile' && method === 'POST') return handleUsersEducationProfile(db, id, body)
    if (subresource === 'teacher-verification' && method === 'POST') return handleUsersTeacherVerification(db, id, body)
    if (subresource === 'guardian-consent' && method === 'POST') return handleUsersGuardianConsent(db, id, body)
    if (subresource === 'payout-limit' && method === 'POST') {
      const { limitCedis, actorId } = body
      await run(db, `UPDATE users SET payout_balance_limit_cedis = ${Number(limitCedis)}, updated_at = ${sqlStr(nowIso())} WHERE id = ${sqlStr(id)}`)
      const user = await queryOne(db, `SELECT * FROM users WHERE id = ${sqlStr(id)}`)
      return json({ ok: true, data: toCamelCase(user) })
    }
  }

  // GENERIC CRUD - only for known tables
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
    const origin = request.headers.get('origin') ?? '*'
    try {
      const res = await handleRequest(request, env)
      const headers = new Headers(res.headers)
      headers.set('Access-Control-Allow-Origin', origin)
      headers.set('Access-Control-Allow-Credentials', 'true')
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers })
    } catch (e: any) {
      return new Response(JSON.stringify({ ok: false, error: e.message, stack: String(e.stack).slice(0, 300) }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Credentials': 'true' },
      })
    }
  },
}
