import { create } from 'zustand'
import type { User, Session } from '../lib/types'

const API_BASE = (import.meta as any).env.VITE_API_URL || 'https://skuul-api.aaronashong111.workers.dev'

export interface DataProvider {
  login: (email: string, password: string) => Promise<{ ok: boolean; data?: any; error?: string }>
  registerBasic: (input: { email: string; password: string; displayName: string; phone?: string }) => Promise<{ ok: boolean; data?: any; error?: string }>
  verifyEmail: (userId: string, code: string) => Promise<{ ok: boolean; error?: string }>
  resendVerification: (userId: string) => Promise<{ ok: boolean; error?: string }>
  logout: () => Promise<Response>
  getSession: () => Promise<{ ok: boolean; data?: Session }>
  listAllUsers: () => Promise<{ ok: boolean; data?: any[] }>
  resetPassword: (email: string, token: string, newPassword: string) => Promise<{ ok: boolean; data?: any; error?: string }>
}

async function apiRequest(method: string, path: string, body?: unknown): Promise<Response> {
  const headers: Record<string, string> = {}
  if (body) headers['Content-Type'] = 'application/json'
  return fetch(`${API_BASE}/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'include',
  })
}

async function apiJson<T>(method: string, path: string, body?: unknown): Promise<{ ok: boolean; data?: T; error?: string }> {
  const res = await apiRequest(method, path, body)
  let data: any
  try { data = await res.json() } catch { data = { error: `HTTP ${res.status}` } }
  if (!res.ok) return { ok: false, error: data?.error ?? `Request failed (${res.status})` }
  return { ok: true, data }
}

export const api: DataProvider = {
  login: (email, password) => apiJson('POST', '/auth/login', { email, password }),
  registerBasic: (input) => apiJson('POST', '/auth/register', input),
  verifyEmail: (userId, code) => apiJson('POST', '/auth/verify-email', { userId, code }),
  resendVerification: (userId) => apiJson('POST', '/auth/verify-email/resend', { userId }),
  logout: () => apiRequest('POST', '/auth/logout'),
  getSession: () => apiJson('GET', '/auth/session'),
  listAllUsers: () => apiJson('GET', '/admin/users'),
  resetPassword: (email: string, token: string, newPassword: string) =>
    apiJson('POST', '/auth/password-reset/confirm', { email, token, newPassword }),
}

interface AppStore {
  session: Session | null
  user: User | null
  setSession: (s: Session | null) => void
  setUser: (u: User | null) => void
}

export const useAppStore = create<AppStore>((set) => ({
  session: null,
  user: null,
  setSession: (s: Session | null) => set({ session: s }),
  setUser: (u: User | null) => set({ user: u }),
}))

export function useUser() {
  return useAppStore((s) => s.user)
}

export function useSession() {
  return useAppStore((s) => s.session)
}
