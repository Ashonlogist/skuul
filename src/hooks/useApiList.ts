import { useCallback, useEffect, useState } from 'react'
import { api, type ListParams, type TableName } from '../lib/api'

export function useApiList<T = any>(table: TableName, params?: ListParams, enabled = true) {
  const [data, setData] = useState<T[]>([])
  const [loading, setLoading] = useState(enabled)
  const [error, setError] = useState<string | null>(null)
  const paramsKey = JSON.stringify(params ?? {})

  const refresh = useCallback(async () => {
    if (!enabled) return
    setLoading(true)
    setError(null)
    const res = await api.list<T>(table, params)
    if (res.ok && res.data) {
      setData(res.data)
    } else {
      setError(res.error ?? `Failed to load ${table}`)
    }
    setLoading(false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, paramsKey, enabled])

  useEffect(() => {
    refresh()
  }, [refresh])

  return { data, setData, loading, error, refresh }
}
