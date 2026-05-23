import { useState, useEffect } from 'react'
import type { ActiveDisplay } from '../api/client'

export function Th({ children }: { children?: React.ReactNode }) {
  return (
    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
      {children}
    </th>
  )
}

function Td({ children }: { children: React.ReactNode }) {
  return <td className="px-4 py-3">{children}</td>
}

function getRemaining(expiresAt: string): number {
  return new Date(expiresAt).getTime() - Date.now()
}

function formatRemaining(ms: number): { text: string; color: string } {
  if (ms <= 0) return { text: 'EXPIRED', color: 'text-red-400' }
  const totalSecs = Math.round(ms / 1000)
  const mins = Math.floor(totalSecs / 60)
  const secs = totalSecs % 60
  const text = `${mins}m ${secs.toString().padStart(2, '0')}s`
  const color =
    ms < 5 * 60 * 1000
      ? 'text-red-400'
      : ms < 10 * 60 * 1000
        ? 'text-amber-400'
        : 'text-emerald-400'
  return { text, color }
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
}

export function DisplayRow({
  display, releasing, onRelease,
}: {
  display: ActiveDisplay
  releasing: boolean
  onRelease: () => void
}) {
  const [remaining, setRemaining] = useState(getRemaining(display.expiresAt))

  useEffect(() => {
    if (display.noExpiry) return
    const t = setInterval(() => setRemaining(getRemaining(display.expiresAt)), 1000)
    return () => clearInterval(t)
  }, [display.expiresAt, display.noExpiry])

  const { text, color } = display.noExpiry
    ? { text: '∞ Pinned', color: 'text-violet-400' }
    : formatRemaining(remaining)

  return (
    <tr className="border-b border-surface-700 last:border-0 hover:bg-surface-700/50 transition-colors">
      <Td>
        <span className="font-mono text-brand-400 font-semibold">{display.display}</span>
        {display.noExpiry && (
          <span className="ml-2 rounded px-1 py-0.5 text-[10px] font-semibold bg-violet-900/50 text-violet-400 border border-violet-800/60">PINNED</span>
        )}
      </Td>
      <Td><span className="font-mono text-slate-300">{display.vncPort}</span></Td>
      <Td><span className="font-mono text-slate-300">{display.pid}</span></Td>
      <Td>
        <span className="font-mono text-slate-400 text-xs" title={display.leaseId}>
          {display.leaseId.slice(0, 8)}…
        </span>
      </Td>
      <Td><span className="text-slate-400 text-xs">{formatTime(display.checkedOutAt)}</span></Td>
      <Td><span className={`font-mono font-semibold ${color}`}>{text}</span></Td>
      <Td>
        <div className="flex gap-2">
          <a
            href={`/novnc/vnc.html?path=ws/vnc/${display.vncPort}&autoconnect=true&resize=scale&bell=false`}
            target="_blank"
            rel="noreferrer"
            className="rounded-lg border border-brand-700/60 bg-brand-900/30 px-3 py-1 text-xs text-brand-400 transition-colors hover:bg-brand-800/40 hover:text-brand-300"
          >
            View
          </a>
          <button
            onClick={onRelease}
            disabled={releasing}
            className="rounded-lg border border-red-800/60 bg-red-900/30 px-3 py-1 text-xs text-red-400 transition-colors hover:bg-red-800/40 hover:text-red-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {releasing ? 'Releasing…' : 'Release'}
          </button>
        </div>
      </Td>
    </tr>
  )
}
