import { useState, useEffect, useCallback } from 'react'
import { fetchStatus } from '../api/client'
import type { StatusResponse } from '../api/client'

const REFRESH_INTERVAL = 30_000 // fallback poll — SSE handles real-time updates

export function useStatusFetcher() {
  const [status, setStatus] = useState<StatusResponse | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null)
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const data = await fetchStatus()
      setStatus(data)
      setError(null)
      setLastUpdated(new Date())
    } catch (err) {
      setError(String(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refresh()
    const es = new EventSource('/api/events')
    es.onmessage = (e) => { if (e.data === 'change') refresh() }
    es.onerror = () => {} // EventSource auto-reconnects; fallback poll covers the gap
    const t = setInterval(refresh, REFRESH_INTERVAL)
    return () => {
      es.close()
      clearInterval(t)
    }
  }, [refresh])

  return { status, error, lastUpdated, loading, refresh }
}
