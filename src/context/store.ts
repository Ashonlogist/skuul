import { create } from 'zustand'
import type { DataProvider, Session, AdminSession } from '../lib/providers/types'
import type { User, ID } from '../lib/types'
import { createD1Provider } from '../lib/providers/d1'

export const api: DataProvider = createD1Provider()

type Theme = 'light' | 'dark' | 'neon'

interface AppStore {
  session: Session | null
  user: User | null
  adminSession: AdminSession | null
  initializing: boolean
  theme: Theme
  setSession: (s: Session | null) => void
  setUser: (u: User | null) => void
  setAdmin: (a: AdminSession | null) => void
  setInitializing: (b: boolean) => void
  setTheme: (t: Theme) => void
}

const savedTheme = (localStorage.getItem('skuul.theme') ?? 'light') as Theme

function safeJsonParse<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    sessionStorage.removeItem(key)
    return fallback
  }
}

export const useAppStore = create<AppStore>((set) => ({
  session: null,
  user: null,
  adminSession: safeJsonParse<AdminSession | null>('skuul.admin.session', null),
  initializing: true,
  theme: savedTheme,
  setSession: (session) => set({ session }),
  setUser: (user) => set({ user }),
  setAdmin: (admin) => {
    if (admin) sessionStorage.setItem('skuul.admin.session', JSON.stringify(admin))
    else sessionStorage.removeItem('skuul.admin.session')
    set({ adminSession: admin })
  },
  setInitializing: (initializing) => set({ initializing }),
  setTheme: (theme) => {
    localStorage.setItem('skuul.theme', theme)
    document.documentElement.setAttribute('data-theme', theme)
    set({ theme })
  },
}))

export function useApi(): DataProvider {
  return api
}

export function useUser(): User | null {
  return useAppStore((s) => s.user)
}

export function useUserId(): ID | null {
  return useAppStore((s) => s.user?.id ?? null)
}

export function isAdminAuthed(): boolean {
  return Boolean(safeJsonParse<AdminSession | null>('skuul.admin.session', null))
}
