import type { ArchivedDisplay } from '../api/client'

interface Props {
  archive: ArchivedDisplay[]
}

const REASON_STYLES: Record<ArchivedDisplay['reason'], { label: string; classes: string }> = {
  released: { label: 'Released', classes: 'bg-emerald-900/40 text-emerald-400 border-emerald-800/60' },
  expired: { label: 'Expired', classes: 'bg-amber-900/40 text-amber-400 border-amber-800/60' },
  restart_cleanup: { label: 'Restart', classes: 'bg-slate-800/60 text-slate-400 border-slate-700/60' },
}

export function ArchiveLog({ archive }: Props) {
  if (archive.length === 0) {
    return (
      <div className="flex h-24 items-center justify-center rounded-xl border border-surface-600 bg-surface-800">
        <p className="text-slate-500">No archived displays yet</p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-surface-600 bg-surface-800">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-surface-600 text-left">
            <Th>Display</Th>
            <Th>Lease ID</Th>
            <Th>Archived At</Th>
            <Th>Duration</Th>
            <Th>Reason</Th>
          </tr>
        </thead>
        <tbody>
          {archive.map((d) => {
            const style = REASON_STYLES[d.reason]
            const duration = getDuration(d.checkedOutAt, d.archivedAt)
            return (
              <tr key={d.id} className="border-b border-surface-700 last:border-0 hover:bg-surface-700/30 transition-colors">
                <Td>
                  <span className="font-mono text-slate-300">{d.display}</span>
                </Td>
                <Td>
                  <span className="font-mono text-slate-500 text-xs" title={d.leaseId}>
                    {d.leaseId.slice(0, 8)}…
                  </span>
                </Td>
                <Td>
                  <span className="text-slate-400 text-xs">{formatTime(d.archivedAt)}</span>
                </Td>
                <Td>
                  <span className="font-mono text-slate-400 text-xs">{duration}</span>
                </Td>
                <Td>
                  <span className={`rounded-md border px-2 py-0.5 text-xs font-medium ${style.classes}`}>
                    {style.label}
                  </span>
                </Td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
      {children}
    </th>
  )
}

function Td({ children }: { children: React.ReactNode }) {
  return <td className="px-4 py-3">{children}</td>
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

function getDuration(checkedOut: string, archivedAt: string): string {
  const ms = new Date(archivedAt).getTime() - new Date(checkedOut).getTime()
  const totalSecs = Math.round(ms / 1000)
  const mins = Math.floor(totalSecs / 60)
  const secs = totalSecs % 60
  return `${mins}m ${secs.toString().padStart(2, '0')}s`
}
