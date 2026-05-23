import { useState, useEffect } from 'react'
import type { ActiveDisplay } from '../api/client'

const RATE_OPTIONS = [
  { label: '3s',  value: 3_000 },
  { label: '5s',  value: 5_000 },
  { label: '10s', value: 10_000 },
  { label: '30s', value: 30_000 },
  { label: '60s', value: 60_000 },
]

interface Props {
  displays: ActiveDisplay[]
}

export function GridView({ displays }: Props) {
  const [interval, setIntervalMs] = useState(10_000)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const t = setInterval(() => setTick(n => n + 1), interval)
    return () => clearInterval(t)
  }, [interval])

  return (
    <div className="space-y-4">
      {/* Controls */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          {displays.length === 0 ? 'No active displays' : `${displays.length} active display${displays.length !== 1 ? 's' : ''}`}
        </p>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>Refresh</span>
          <select
            value={interval}
            onChange={e => setIntervalMs(Number(e.target.value))}
            className="rounded-lg border border-surface-600 bg-surface-800 px-2 py-1 text-xs text-slate-400 focus:outline-none focus:border-brand-600"
          >
            {RATE_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {displays.length === 0 ? (
        <div className="flex h-64 items-center justify-center rounded-xl border border-surface-600 bg-surface-800">
          <p className="text-slate-500">No active displays — check out a display to see it here</p>
        </div>
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))' }}>
          {displays.map(d => (
            <GridCell key={d.id} display={d} tick={tick} />
          ))}
        </div>
      )}
    </div>
  )
}

function GridCell({ display, tick }: { display: ActiveDisplay; tick: number }) {
  const displayNumber = parseInt(display.display.slice(1))
  const src = `/api/thumbnail/${displayNumber}?t=${tick}`
  const [loaded, setLoaded] = useState(false)
  const [err, setErr] = useState(false)

  useEffect(() => { setErr(false) }, [tick])

  return (
    <div className="overflow-hidden rounded-xl border border-surface-600 bg-surface-800">
      {/* Thumbnail */}
      <a
        href={`/novnc/vnc.html?path=ws/vnc/${display.vncPort}&autoconnect=true&resize=scale&bell=false`}
        target="_blank"
        rel="noreferrer"
        className="block relative bg-surface-950"
        style={{ paddingBottom: '56.25%' /* 16:9 */ }}
        title="Open in noVNC"
      >
        {!loaded && !err && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-600">Capturing…</div>
        )}
        {err && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-600">Unavailable</div>
        )}
        <img
          src={src}
          alt={display.display}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${loaded && !err ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => { setLoaded(true); setErr(false) }}
          onError={() => { setErr(true); setLoaded(false) }}
        />
      </a>

      {/* Label bar */}
      <div className="flex items-center justify-between px-3 py-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-sm font-semibold text-brand-400">{display.display}</span>
          {display.noExpiry && (
            <span className="rounded px-1 py-0.5 text-[10px] font-semibold bg-violet-900/50 text-violet-400 border border-violet-800/60">PINNED</span>
          )}
        </div>
        <span className="font-mono text-xs text-slate-500">
          {display.noExpiry ? '∞' : formatRemaining(display.expiresAt)}
        </span>
      </div>
    </div>
  )
}

function formatRemaining(expiresAt: string): string {
  const ms = new Date(expiresAt).getTime() - Date.now()
  if (ms <= 0) return 'EXPIRED'
  const totalSecs = Math.round(ms / 1000)
  const mins = Math.floor(totalSecs / 60)
  const secs = totalSecs % 60
  return `${mins}m ${secs.toString().padStart(2, '0')}s`
}
