import type { StatusResponse } from '../api/client'

interface Props {
  status: StatusResponse
}

export function StatsBar({ status }: Props) {
  const utilPct = status.maxConcurrent > 0
    ? Math.round((status.active / status.maxConcurrent) * 100)
    : 0

  const barColor = utilPct >= 80
    ? 'bg-red-500'
    : utilPct >= 50
      ? 'bg-amber-500'
      : 'bg-brand-500'

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <StatCard label="Active" value={`${status.active} / ${status.maxConcurrent}`}>
        <div className="mt-2 h-1.5 rounded-full bg-surface-700">
          <div
            className={`h-full rounded-full transition-all ${barColor}`}
            style={{ width: `${utilPct}%` }}
          />
        </div>
      </StatCard>

      <StatCard label="Total Issued" value={status.totalIssued.toString()} />

      <StatCard
        label="Last Sweep"
        value={
          status.lastSweeperRun
            ? formatRelative(status.lastSweeperRun)
            : 'not yet'
        }
      />

      <StatCard
        label="Capacity"
        value={`${utilPct}%`}
        valueClass={utilPct >= 80 ? 'text-red-400' : utilPct >= 50 ? 'text-amber-400' : 'text-brand-400'}
      />
    </div>
  )
}

function StatCard({
  label,
  value,
  valueClass = 'text-white',
  children,
}: {
  label: string
  value: string
  valueClass?: string
  children?: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-surface-600 bg-surface-800 px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold font-mono ${valueClass}`}>{value}</p>
      {children}
    </div>
  )
}

function formatRelative(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const secs = Math.round(diff / 1000)
  if (secs < 60) return `${secs}s ago`
  return `${Math.round(secs / 60)}m ago`
}
