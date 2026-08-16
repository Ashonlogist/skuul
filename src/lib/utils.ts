import type { ID } from './types'

export function uid(prefix = 'id'): ID {
  const rand = Math.random().toString(36).slice(2, 10)
  return `${prefix}_${Date.now().toString(36)}${rand}`
}

export function nowIso(): string {
  return new Date().toISOString()
}

export function formatCedis(amount: number): string {
  return new Intl.NumberFormat('en-GH', {
    style: 'currency',
    currency: 'GHS',
    minimumFractionDigits: 2,
  }).format(amount)
}

export function formatDate(iso?: string): string {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('en-GH', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function formatDateShort(iso?: string): string {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GH', { day: 'numeric', month: 'short' })
}

export function timeAgo(iso: string): string {
  const seconds = Math.floor((Date.now() - new Date(iso).getTime()) / 1000)
  if (seconds < 60) return 'just now'
  const mins = Math.floor(seconds / 60)
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  const weeks = Math.floor(days / 7)
  if (weeks < 5) return `${weeks}w ago`
  const months = Math.floor(days / 30)
  if (months < 12) return `${months}mo ago`
  return `${Math.floor(days / 365)}y ago`
}

export function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}

export function addDays(iso: string, days: number): string {
  const d = new Date(iso)
  d.setDate(d.getDate() + days)
  return d.toISOString()
}

export function startOfDayIso(): string {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.toISOString()
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7)
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n))
}

export function safeJsonParse<T>(raw: string | null, fallback: T): T {
  if (!raw) return fallback
  try {
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function truncate(text: string, len: number): string {
  if (text.length <= len) return text
  return text.slice(0, len).trimEnd() + '…'
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('')
}

export function sha256Hex(text: string): Promise<string> {
  return crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)).then((buf) =>
    Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join(''),
  )
}

export function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)
}

export function isGhanaPhone(value: string): boolean {
  return /^(\+?233|0)[2-9]\d{8}$/.test(value.replace(/[\s-]/g, ''))
}

export function isValidMomo(value: string): boolean {
  return /^(\+?233|0)(24|25|26|54|55|59|27|57|20|50|53|23|28|56)\d{7}$/.test(value.replace(/[\s-]/g, ''))
}

export function detectMomoProvider(phone: string): 'mtn' | 'vodafone' | 'airteltigo' | 'unknown' {
  const digits = phone.replace(/[\s-]/g, '').replace(/^\+?233/, '0')
  const prefixes = {
    mtn: ['24', '25', '26', '54', '55', '59'],
    vodafone: ['20', '50', '53', '23', '28', '56'],
    airteltigo: ['27', '57'],
  }
  for (const [provider, pfx] of Object.entries(prefixes)) {
    if (pfx.some((p) => digits.startsWith(p))) return provider as 'mtn' | 'vodafone' | 'airteltigo'
  }
  return 'unknown'
}

export function videoDurationLabel(sec?: number): string {
  if (!sec) return ''
  const m = Math.floor(sec / 60)
  const s = sec % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

export function online(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine
}

export function formatPercent(n: number): string {
  return `${Math.round(n)}%`
}

export function sortByDate<T>(items: T[], key: (item: T) => string, dir: 'asc' | 'desc' = 'desc'): T[] {
  return [...items].sort((a, b) => {
    const diff = new Date(key(a)).getTime() - new Date(key(b)).getTime()
    return dir === 'asc' ? diff : -diff
  })
}
