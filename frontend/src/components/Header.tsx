export type View = 'dashboard' | 'grid'

function MonitorIcon() {
  return (
    <svg className="h-7 w-7" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect x="10" y="14" width="44" height="28" rx="3" fill="#26264a" stroke="#7c3aed" strokeWidth="2"/>
      <rect x="13" y="17" width="38" height="22" rx="2" fill="#4f46e5" opacity="0.8"/>
      <circle cx="32" cy="28" r="3" fill="#a78bfa"/>
      <circle cx="32" cy="28" r="1.5" fill="white"/>
      <rect x="29" y="42" width="6" height="5" rx="1" fill="#26264a" stroke="#7c3aed" strokeWidth="1.5"/>
      <rect x="22" y="47" width="20" height="3" rx="1.5" fill="#26264a" stroke="#7c3aed" strokeWidth="1.5"/>
      <circle cx="43" cy="35" r="2" fill="#34d399"/>
      <circle cx="47" cy="35" r="2" fill="#fbbf24"/>
    </svg>
  )
}

function PulsingDot({ active }: { active: boolean }) {
  return (
    <span className="relative flex h-2.5 w-2.5">
      {active && (
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
      )}
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${active ? 'bg-emerald-400' : 'bg-red-500'}`} />
    </span>
  )
}

function NavTabs({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  return (
    <nav className="flex items-center gap-1">
      {(['dashboard', 'grid'] as View[]).map(v => (
        <button
          key={v}
          onClick={() => onChange(v)}
          className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors capitalize ${
            view === v
              ? 'bg-brand-900/50 text-brand-300 border border-brand-700/60'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          {v === 'grid' ? 'Grid' : 'Dashboard'}
        </button>
      ))}
    </nav>
  )
}

function StatusLine({ error, lastUpdated }: { error: string | null; lastUpdated: Date | null }) {
  if (error) return <span className="text-xs text-slate-500">Service unreachable</span>
  if (!lastUpdated) return <span className="text-xs text-slate-500">Connecting…</span>
  const formatted = lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  return <span className="text-xs text-slate-500">Updated {formatted}</span>
}

interface HeaderProps {
  view: View
  onViewChange: (v: View) => void
  error: string | null
  lastUpdated: Date | null
  onRefresh: () => void
}

export function Header({ view, onViewChange, error, lastUpdated, onRefresh }: HeaderProps) {
  return (
    <header className="border-b border-surface-700 bg-surface-900">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <div className="flex items-center gap-3">
          <MonitorIcon />
          <div>
            <h1 className="text-lg font-bold tracking-tight text-white">vncPool</h1>
            <p className="text-xs text-slate-500">Virtual Display Manager</p>
          </div>
        </div>
        <NavTabs view={view} onChange={onViewChange} />
        <div className="flex items-center gap-3">
          <PulsingDot active={!error} />
          <StatusLine error={error} lastUpdated={lastUpdated} />
          <button
            onClick={onRefresh}
            className="rounded-lg border border-surface-600 bg-surface-800 px-3 py-1.5 text-xs text-slate-400 transition-colors hover:bg-surface-700 hover:text-slate-200"
          >
            Refresh
          </button>
        </div>
      </div>
    </header>
  )
}

export function ErrorBanner({ error }: { error: string }) {
  return (
    <div className="rounded-xl border border-red-800/60 bg-red-900/20 px-5 py-4 text-red-400">
      <p className="font-semibold">Cannot reach vncPool service</p>
      <p className="mt-1 text-sm opacity-80">{error}</p>
    </div>
  )
}

export function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-3 flex items-center gap-1 text-sm font-semibold uppercase tracking-wider text-slate-400">
      {children}
    </h2>
  )
}
