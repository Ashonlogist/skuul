import type { Grade, User } from './types'

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ')
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function formatGHS(amount: number | undefined | null): string {
  const n = Number(amount ?? 0)
  if (!Number.isFinite(n)) return 'GHS 0'
  return `GHS ${n.toLocaleString('en-GH', {
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`
}

export function formatCompact(num: number | undefined | null): string {
  const n = Number(num ?? 0)
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

export function formatRelativeTime(iso?: string | null): string {
  if (!iso) return ''
  const ms = Date.now() - new Date(iso).getTime()
  if (Number.isNaN(ms)) return ''
  const sec = Math.floor(ms / 1000)
  if (sec < 60) return 'just now'
  const min = Math.floor(sec / 60)
  if (min < 60) return `${min}m ago`
  const hr = Math.floor(min / 60)
  if (hr < 24) return `${hr}h ago`
  const day = Math.floor(hr / 24)
  if (day < 7) return `${day}d ago`
  return new Date(iso).toLocaleDateString('en-GH', { month: 'short', day: 'numeric' })
}

export function formatDate(iso?: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('en-GH', { month: 'short', day: 'numeric', year: 'numeric' })
}

export function getInitials(name?: string | null): string {
  if (!name) return 'SK'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function avatarColor(seed?: string | null): string {
  const palette = [
    'bg-[#1a4f8a] text-white',
    'bg-[#15803d] text-white',
    'bg-[#b45309] text-white',
    'bg-[#0f766e] text-white',
    'bg-[#7c2d12] text-white',
    'bg-[#334155] text-white',
  ]
  const s = seed || 'skuul'
  let hash = 0
  for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) | 0
  return palette[Math.abs(hash) % palette.length]
}

export function levelLabel(level?: string | null): string {
  switch (level) {
    case 'JHS':
      return 'JHS / BECE'
    case 'SHS':
      return 'SHS / WASSCE'
    case 'UNIVERSITY':
      return 'University'
    default:
      return level || 'Other'
  }
}

export function calcWASSCEGrade(percent: number): { letter: string; point: number } {
  if (percent >= 80) return { letter: 'A1', point: 1 }
  if (percent >= 75) return { letter: 'B2', point: 2 }
  if (percent >= 70) return { letter: 'B3', point: 3 }
  if (percent >= 65) return { letter: 'C4', point: 4 }
  if (percent >= 60) return { letter: 'C5', point: 5 }
  if (percent >= 55) return { letter: 'C6', point: 6 }
  if (percent >= 50) return { letter: 'D7', point: 7 }
  if (percent >= 40) return { letter: 'E8', point: 8 }
  return { letter: 'F9', point: 9 }
}

export function calcUniGradePoint(percent: number): { letter: string; gp: number } {
  if (percent >= 80) return { letter: 'A', gp: 4.0 }
  if (percent >= 75) return { letter: 'B+', gp: 3.5 }
  if (percent >= 70) return { letter: 'B', gp: 3.0 }
  if (percent >= 65) return { letter: 'C+', gp: 2.5 }
  if (percent >= 60) return { letter: 'C', gp: 2.0 }
  if (percent >= 55) return { letter: 'D+', gp: 1.5 }
  if (percent >= 50) return { letter: 'D', gp: 1.0 }
  return { letter: 'F', gp: 0.0 }
}

export function computeGPA(grades: Grade[]): number {
  if (!grades.length) return 0
  let totalPoints = 0
  for (const g of grades) {
    const pct = g.max_score > 0 ? (Number(g.score) / Number(g.max_score)) * 100 : 0
    totalPoints += calcUniGradePoint(pct).gp
  }
  return Number((totalPoints / grades.length).toFixed(2))
}

export function computeWASSCEAggregate(grades: Grade[]): number | null {
  if (!grades.length) return null
  const points = grades
    .map((g) => calcWASSCEGrade(g.max_score > 0 ? (Number(g.score) / Number(g.max_score)) * 100 : 0).point)
    .sort((a, b) => a - b)
  return points.slice(0, 6).reduce((a, b) => a + b, 0)
}

export function isTruthyFlag(val: unknown): boolean {
  return val === true || val === 1 || val === '1'
}

export function parseJsonArray<T = any>(val: unknown): T[] {
  if (Array.isArray(val)) return val as T[]
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

export function parseJsonObject<T extends Record<string, any> = Record<string, any>>(val: unknown): T {
  if (val && typeof val === 'object' && !Array.isArray(val)) return val as T
  if (typeof val === 'string') {
    try {
      const parsed = JSON.parse(val)
      return parsed && typeof parsed === 'object' ? parsed : ({} as T)
    } catch {
      return {} as T
    }
  }
  return {} as T
}

/** Converts camelCase keys returned by api-worker.ts to snake_case SQL keys */
export function normalizeRow<T = any>(raw: any): T {
  if (!raw || typeof raw !== 'object') return raw
  const out: Record<string, any> = {}
  for (const [key, value] of Object.entries(raw)) {
    const snake = key.replace(/([A-Z])/g, '_$1').toLowerCase()
    out[snake] = value
  }
  return out as T
}

export function normalizeUser(raw: any): User {
  const row = normalizeRow<any>(raw)
  return {
    id: row.id,
    email: row.email ?? '',
    email_lower: row.email_lower ?? (row.email ?? '').toLowerCase(),
    phone: row.phone ?? null,
    display_name: row.display_name || row.email?.split('@')[0] || 'Skuuldent',
    role: row.role ?? 'skuuldent',
    education_level: row.education_level ?? 'OTHER',
    school_id: row.school_id ?? null,
    school_name: row.school_name ?? null,
    program: row.program ?? null,
    dob: row.dob ?? null,
    requires_guardian: isTruthyFlag(row.requires_guardian) ? 1 : 0,
    guardian: row.guardian ? parseJsonObject(row.guardian) as any : undefined,
    guardian_consent_status: row.guardian_consent_status ?? 'not_required',
    teacher_verification_tier: row.teacher_verification_tier ?? 'none',
    teacher_verification_reason: row.teacher_verification_reason ?? null,
    payout_balance_limit_cedis: Number(row.payout_balance_limit_cedis ?? 0),
    payout_balance: Number(row.payout_balance ?? 0),
    content_review_priority: row.content_review_priority ?? 'normal',
    avatar_url: row.avatar_url ?? null,
    bio: row.bio ?? null,
    onboarded: isTruthyFlag(row.onboarded) ? 1 : 0,
    email_verified: isTruthyFlag(row.email_verified) ? 1 : 0,
    subscribed: isTruthyFlag(row.subscribed) ? 1 : 0,
    locale: row.locale ?? 'en',
    roles: parseJsonArray<string>(row.roles),
    metadata: parseJsonObject(row.metadata),
    disabled: isTruthyFlag(row.disabled) ? 1 : 0,
    last_seen: row.last_seen ?? null,
    created_at: row.created_at ?? nowIso(),
    updated_at: row.updated_at ?? nowIso(),
  }
}

export function ageFromDob(dob?: string | null): number | null {
  if (!dob) return null
  const ms = Date.now() - new Date(dob).getTime()
  if (Number.isNaN(ms)) return null
  return Math.floor(ms / (365.25 * 24 * 3600 * 1000))
}

export function userNameById(users: User[], userId?: string | null): string {
  if (!userId) return 'Unknown'
  return users.find((u) => u.id === userId)?.display_name ?? 'Member'
}
