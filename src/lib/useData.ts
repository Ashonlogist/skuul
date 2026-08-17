import { useCallback, useEffect, useRef, useState } from 'react'
import type { ApiResult } from './providers/types'
import { api } from '../context/store'

// Small data-loading hook used across feature screens. Returns the result
// (or undefined while loading), a loading flag, and a refresh function.
export function useApiData<T>(fn: () => Promise<ApiResult<T>>, deps: unknown[] = []) {
  const [data, setData] = useState<T | undefined>(undefined)
  const [error, setError] = useState<string | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const fnRef = useRef(fn)
  fnRef.current = fn

  const refresh = useCallback(async () => {
    try {
      setLoading(true)
      const res = await fnRef.current()
      if (res.ok && res.data !== undefined) setData(res.data)
      else setError(res.error)
      setLoading(false)
    } catch (e) {
      setError((e as Error).message); setLoading(false)
    }
  }, [])

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        setLoading(true)
        const res = await fnRef.current()
        if (!alive) return
        if (res.ok && res.data !== undefined) setData(res.data)
        else setError(res.error)
        setLoading(false)
      } catch (e) {
        if (alive) { setError((e as Error).message); setLoading(false) }
      }
    })()
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { data, error, loading, refresh }
}

export { api }

// Convenience hook: all users (local provider returns seeded + new users;
// Supabase adapter resolves via PostgREST). Pages use this to render display names.
export function useUsers() {
  const { data, ...rest } = useApiData(() => api.listAllUsers(), [])
  return { users: data ?? [], ...rest }
}

export function useUserMap() {
  const { users } = useUsers()
  return new Map(users.map((u) => [u.id, u]))
}

