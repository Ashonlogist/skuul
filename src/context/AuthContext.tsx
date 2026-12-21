import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api } from '../lib/api'
import type { Session, User } from '../lib/types'
import { normalizeUser } from '../lib/utils'

interface AuthContextValue {
  user: User | null
  session: Session | null
  loading: boolean
  isDark: boolean
  dataSaver: boolean
  unreadCount: number
  toggleTheme: () => void
  toggleDataSaver: () => void
  refreshSession: () => Promise<void>
  refreshUnread: () => Promise<void>
  setSessionData: (session: Session | null) => void
  updateCurrentUser: (user: User) => void
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)
const SESSION_KEY = 'skuul.session'

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY)
      if (!raw) return null
      const parsed = JSON.parse(raw)
      if (parsed?.user) {
        return {
          authUserId: parsed.authUserId ?? parsed.user.id,
          user: normalizeUser(parsed.user),
        }
      }
      return null
    } catch {
      return null
    }
  })
  const [loading, setLoading] = useState(true)
  const [unreadCount, setUnreadCount] = useState(0)

  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return localStorage.getItem('skuul.theme') === 'dark'
  })

  const [dataSaver, setDataSaver] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false
    return localStorage.getItem('skuul.datasaver') === '1'
  })

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark)
    try {
      localStorage.setItem('skuul.theme', isDark ? 'dark' : 'light')
    } catch {}
  }, [isDark])

  useEffect(() => {
    document.documentElement.classList.toggle('data-saver', dataSaver)
    try {
      localStorage.setItem('skuul.datasaver', dataSaver ? '1' : '0')
    } catch {}
  }, [dataSaver])

  const setSessionData = useCallback((next: Session | null) => {
    setSession(next)
    try {
      if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next))
      else localStorage.removeItem(SESSION_KEY)
    } catch {}
  }, [])

  const updateCurrentUser = useCallback(
    (user: User) => {
      const next: Session = { authUserId: user.id, user: normalizeUser(user) }
      setSessionData(next)
    },
    [setSessionData]
  )

  const refreshSession = useCallback(async () => {
    const res = await api.getSession()
    if (res.ok && res.data?.user) {
      setSessionData(res.data)
    } else if (res.status === 401 || res.status === 404) {
      setSessionData(null)
    }
  }, [setSessionData])

  const refreshUnread = useCallback(async () => {
    const uid = session?.user?.id
    if (!uid) {
      setUnreadCount(0)
      return
    }
    const res = await api.list<any>('notifications', { userId: uid, limit: 100 })
    if (res.ok && res.data) {
      setUnreadCount(res.data.filter((n) => !n.read).length)
    }
  }, [session?.user?.id])

  useEffect(() => {
    let active = true
    ;(async () => {
      await refreshSession()
      if (active) setLoading(false)
    })()
    return () => {
      active = false
    }
  }, [refreshSession])

  useEffect(() => {
    refreshUnread()
  }, [refreshUnread])

  const toggleTheme = useCallback(() => setIsDark((d) => !d), [])
  const toggleDataSaver = useCallback(() => setDataSaver((d) => !d), [])

  const logout = useCallback(async () => {
    await api.logout()
    setSessionData(null)
    setUnreadCount(0)
  }, [setSessionData])

  return (
    <AuthContext.Provider
      value={{
        user: session?.user ?? null,
        session,
        loading,
        isDark,
        dataSaver,
        unreadCount,
        toggleTheme,
        toggleDataSaver,
        refreshSession,
        refreshUnread,
        setSessionData,
        updateCurrentUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
