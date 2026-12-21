import type { AdminSession, ApiResult, Session, User } from './types'
import { normalizeRow, normalizeUser } from './utils'

export const API_BASE: string = (
  (import.meta as any).env?.VITE_API_URL || 'https://skuul-api.aaronashong111.workers.dev'
).replace(/\/$/, '')

export type TableName =
  | 'users'
  | 'schools'
  | 'school_claims'
  | 'school_join_applications'
  | 'clubs'
  | 'club_memberships'
  | 'club_posts'
  | 'classrooms'
  | 'enrollments'
  | 'lessons'
  | 'courses'
  | 'course_progress'
  | 'academic_years'
  | 'terms_or_semesters'
  | 'grades'
  | 'gpa_summaries'
  | 'qa_questions'
  | 'qa_answers'
  | 'reels'
  | 'reel_comments'
  | 'follows'
  | 'engagement_events'
  | 'long_form_posts'
  | 'post_subscriptions'
  | 'research_projects'
  | 'research_sources'
  | 'research_outline_items'
  | 'project_archive_entries'
  | 'tests'
  | 'test_questions'
  | 'test_attempts'
  | 'answer_verifications'
  | 'competitions'
  | 'competition_entries'
  | 'leaderboards'
  | 'news_posts'
  | 'events'
  | 'marketplace_items'
  | 'orders'
  | 'library_items'
  | 'subscriptions'
  | 'ledger_entries'
  | 'creator_scores'
  | 'payouts'
  | 'teacher_verifications'
  | 'guardian_consents'
  | 'documents'
  | 'admin_audit_log'
  | 'reports'
  | 'notifications'
  | 'transcripts'
  | 'live_sessions'
  | 'whiteboard_snapshots'

async function request<T = any>(
  method: string,
  path: string,
  body?: unknown
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'include',
    })
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message ? `Network error: ${err.message}` : 'Unable to reach the Skuul API.',
    }
  }

  let payload: any = null
  try {
    payload = await res.json()
  } catch {
    return {
      ok: false,
      status: res.status,
      error: `Unexpected response from server (HTTP ${res.status})`,
    }
  }

  if (!res.ok || payload?.ok === false) {
    return {
      ok: false,
      status: res.status,
      error: payload?.error || `Request failed (HTTP ${res.status})`,
    }
  }

  // Unwrap worker envelope { ok: true, data: ... }
  const unwrapped = payload && 'data' in payload ? payload.data : payload
  return { ok: true, status: res.status, data: unwrapped as T }
}

export interface ListParams {
  userId?: string
  schoolId?: string
  status?: string
  limit?: number
  offset?: number
}

function toQueryString(params?: ListParams): string {
  if (!params) return ''
  const qs = new URLSearchParams()
  if (params.userId) qs.set('userId', params.userId)
  if (params.schoolId) qs.set('schoolId', params.schoolId)
  if (params.status) qs.set('status', params.status)
  if (params.limit !== undefined) qs.set('limit', String(params.limit))
  if (params.offset !== undefined) qs.set('offset', String(params.offset))
  const s = qs.toString()
  return s ? `?${s}` : ''
}

export const api = {
  // ---- Auth ----
  async login(email: string, password: string): Promise<ApiResult<Session>> {
    const res = await request<any>('POST', '/auth/login', { email, password })
    if (!res.ok || !res.data) return res
    return {
      ok: true,
      data: {
        authUserId: res.data.authUserId ?? res.data.user?.id,
        user: normalizeUser(res.data.user),
      },
    }
  },

  async registerBasic(input: {
    email: string
    password: string
    displayName: string
    phone?: string
  }): Promise<ApiResult<{ userId: string; emailVerified: boolean }>> {
    return request('POST', '/auth/register', input)
  },

  async getSession(): Promise<ApiResult<Session>> {
    const res = await request<any>('GET', '/auth/session')
    if (!res.ok || !res.data) return res
    return {
      ok: true,
      data: {
        authUserId: res.data.authUserId ?? res.data.user?.id,
        user: normalizeUser(res.data.user),
      },
    }
  },

  async logout(): Promise<ApiResult<{ ok: boolean }>> {
    return request('POST', '/auth/logout')
  },

  async verifyEmail(userId: string, code: string): Promise<ApiResult<{ ok: boolean }>> {
    return request('POST', '/auth/verify-email', { userId, code })
  },

  async resendVerification(userId: string): Promise<ApiResult<{ ok: boolean }>> {
    return request('POST', '/auth/verify-email/resend', { userId })
  },

  async requestPasswordReset(email: string): Promise<ApiResult<{ ok: boolean }>> {
    return request('POST', '/auth/password-reset/request', { email })
  },

  async resetPassword(email: string, token: string, newPassword: string): Promise<ApiResult<{ ok: boolean }>> {
    return request('POST', '/auth/password-reset/confirm', { email, token, newPassword })
  },

  // ---- Admin ----
  async adminLogin(username: string, password: string): Promise<ApiResult<AdminSession>> {
    return request('POST', '/admin/login', { username, password })
  },

  async adminLogout(): Promise<ApiResult<{ ok: boolean }>> {
    return request('POST', '/admin/logout')
  },

  // ---- Special User Endpoints ----
  async saveEducationProfile(
    userId: string,
    payload: {
      educationLevel: string
      schoolId?: string | null
      schoolName?: string | null
      program?: string | null
      dob?: string | null
      guardian?: { name: string; phone: string }
    }
  ): Promise<ApiResult<User>> {
    const res = await request<any>('POST', `/users/${encodeURIComponent(userId)}/education-profile`, payload)
    return res.ok && res.data ? { ok: true, data: normalizeUser(res.data) } : res
  },

  async submitTeacherVerification(
    userId: string,
    payload: { statement: string; schoolId?: string | null }
  ): Promise<ApiResult<User>> {
    const res = await request<any>('POST', `/users/${encodeURIComponent(userId)}/teacher-verification`, payload)
    return res.ok && res.data ? { ok: true, data: normalizeUser(res.data) } : res
  },

  async submitGuardianConsent(
    userId: string,
    payload: { guardianName: string; guardianPhone: string }
  ): Promise<ApiResult<User>> {
    const res = await request<any>('POST', `/users/${encodeURIComponent(userId)}/guardian-consent`, payload)
    return res.ok && res.data ? { ok: true, data: normalizeUser(res.data) } : res
  },

  async setUserPayoutLimit(
    userId: string,
    payload: { limitCedis: number; actorId: string }
  ): Promise<ApiResult<User>> {
    const res = await request<any>('POST', `/users/${encodeURIComponent(userId)}/payout-limit`, payload)
    return res.ok && res.data ? { ok: true, data: normalizeUser(res.data) } : res
  },

  // ---- Generic Table CRUD (all keys sent in snake_case to match D1 columns) ----
  async list<T = any>(table: TableName, params?: ListParams): Promise<ApiResult<T[]>> {
    const res = await request<any[]>('GET', `/${table}${toQueryString(params)}`)
    if (!res.ok) return res
    const rows = Array.isArray(res.data) ? res.data : []
    return {
      ok: true,
      data: rows.map((r) => (table === 'users' ? normalizeUser(r) : normalizeRow<T>(r))) as T[],
    }
  },

  async get<T = any>(table: TableName, id: string): Promise<ApiResult<T>> {
    const res = await request<any>('GET', `/${table}/${encodeURIComponent(id)}`)
    if (!res.ok || !res.data) return res
    return {
      ok: true,
      data: (table === 'users' ? normalizeUser(res.data) : normalizeRow<T>(res.data)) as T,
    }
  },

  async create<T = any>(table: TableName, body: Record<string, any>): Promise<ApiResult<T>> {
    const res = await request<any>('POST', `/${table}`, body)
    if (!res.ok || !res.data) return res
    return {
      ok: true,
      data: (table === 'users' ? normalizeUser(res.data) : normalizeRow<T>(res.data)) as T,
    }
  },

  async update<T = any>(table: TableName, id: string, body: Record<string, any>): Promise<ApiResult<T>> {
    const res = await request<any>('PATCH', `/${table}/${encodeURIComponent(id)}`, body)
    if (!res.ok || !res.data) return res
    return {
      ok: true,
      data: (table === 'users' ? normalizeUser(res.data) : normalizeRow<T>(res.data)) as T,
    }
  },

  async remove(table: TableName, id: string): Promise<ApiResult<{ ok: boolean }>> {
    return request('DELETE', `/${table}/${encodeURIComponent(id)}`)
  },
}
