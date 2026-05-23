import { useState, useEffect } from 'react'
import type { ActiveDisplay } from '../api/client'

export function ThumbnailCell({ display, tick, thumbnailInterval }: { display: ActiveDisplay; tick: number; thumbnailInterval: number }) {
  const displayNumber = parseInt(display.display.slice(1))
  const src = `/api/thumbnail/${displayNumber}?t=${tick}`
  const [loaded, setLoaded] = useState(false)
  const [err, setErr] = useState(false)

  useEffect(() => { setErr(false) }, [tick])

  return (
    <div className="flex items-start gap-4">
      <div className="relative flex-shrink-0 overflow-hidden rounded-lg border border-surface-600 bg-surface-950" style={{ width: 480, height: 270 }}>
        {!loaded && !err && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-600">
            Capturing…
          </div>
        )}
        {err && (
          <div className="absolute inset-0 flex items-center justify-center text-xs text-slate-600">
            Capture unavailable
          </div>
        )}
        <img
          src={src}
          alt={`${display.display} screenshot`}
          className={`h-full w-full object-cover transition-opacity duration-300 ${loaded && !err ? 'opacity-100' : 'opacity-0'}`}
          onLoad={() => { setLoaded(true); setErr(false) }}
          onError={() => { setErr(true); setLoaded(false) }}
        />
      </div>
      <div className="text-xs text-slate-500 pt-1">
        <p>Updates every {tick > 0 ? `${thumbnailInterval / 1000}s` : '…'}</p>
      </div>
    </div>
  )
}
