import { useState, useCallback } from 'react'
import { adminCheckout } from './api/client'
import { GridView } from './components/GridView'
import { Header, ErrorBanner, SectionTitle, type View } from './components/Header'
import { DashboardSection } from './components/DashboardSection'
import { useStatusFetcher } from './hooks/useStatusFetcher'

export default function App() {
  const { status, error, lastUpdated, loading, refresh } = useStatusFetcher()
  const [view, setView] = useState<View>('dashboard')
  const [showThumbnails, setShowThumbnails] = useState(false)
  const [thumbnailInterval, setThumbnailInterval] = useState(10_000)
  const [spinningUp, setSpinningUp] = useState(false)

  const handleSpinUp = useCallback(async () => {
    setSpinningUp(true)
    try {
      await adminCheckout()
      await refresh()
    } catch (err) {
      alert(`Failed to spin up display: ${err}`)
    } finally {
      setSpinningUp(false)
    }
  }, [refresh])

  return (
    <div className="min-h-screen bg-surface-950 text-slate-100">
      <Header view={view} onViewChange={setView} error={error} lastUpdated={lastUpdated} onRefresh={refresh} />

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        {loading && (
          <div className="flex h-48 items-center justify-center">
            <div className="text-slate-500">Loading…</div>
          </div>
        )}

        {error && !loading && <ErrorBanner error={error} />}

        {status && view === 'grid' && (
          <section>
            <SectionTitle>Grid View</SectionTitle>
            <GridView displays={status.displays} />
          </section>
        )}

        {status && view === 'dashboard' && (
          <DashboardSection
            status={status}
            showThumbnails={showThumbnails}
            setShowThumbnails={setShowThumbnails}
            thumbnailInterval={thumbnailInterval}
            setThumbnailInterval={setThumbnailInterval}
            spinningUp={spinningUp}
            onSpinUp={handleSpinUp}
            onRefresh={refresh}
          />
        )}
      </main>

      <footer className="border-t border-surface-700 py-4 text-center text-xs text-slate-600">
        vncPool · hp · live updates via SSE
      </footer>
    </div>
  )
}
