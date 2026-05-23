import { useState, useEffect, Fragment } from 'react'
import type { ActiveDisplay } from '../api/client'
import { adminRelease } from '../api/client'
import { DisplayRow, Th } from './DisplayRow'
import { ThumbnailCell } from './ThumbnailCell'

interface Props {
  displays: ActiveDisplay[]
  onRefresh: () => void
  showThumbnails: boolean
  thumbnailInterval: number
}

const COL_COUNT = 7

export function DisplayTable({ displays, onRefresh, showThumbnails, thumbnailInterval }: Props) {
  const [releasing, setReleasing] = useState<number | null>(null)
  // Increments on each interval when thumbnails are on — used as cache-buster in img src
  const [thumbTick, setThumbTick] = useState(0)

  useEffect(() => {
    if (!showThumbnails) return
    const t = setInterval(() => setThumbTick(n => n + 1), thumbnailInterval)
    return () => clearInterval(t)
  }, [showThumbnails, thumbnailInterval])

  const handleRelease = async (display: ActiveDisplay) => {
    if (!confirm(`Force-release display ${display.display} (PID ${display.pid})?\n\nThis will immediately kill the Xvfb process.`)) return
    setReleasing(display.id)
    try {
      await adminRelease(display.id)
      onRefresh()
    } catch (err) {
      alert(`Release failed: ${err}`)
    } finally {
      setReleasing(null)
    }
  }

  if (displays.length === 0) {
    return (
      <div className="flex h-32 items-center justify-center rounded-xl border border-surface-600 bg-surface-800">
        <p className="text-slate-500">No active displays</p>
      </div>
    )
  }

  return (
    <div className="overflow-hidden rounded-xl border border-surface-600 bg-surface-800">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-surface-600 text-left">
            <Th>Display</Th>
            <Th>VNC Port</Th>
            <Th>PID</Th>
            <Th>Lease ID</Th>
            <Th>Checked Out</Th>
            <Th>Time Remaining</Th>
            <Th></Th>
          </tr>
        </thead>
        <tbody>
          {displays.map((d) => (
            <Fragment key={d.id}>
              <DisplayRow display={d} releasing={releasing === d.id} onRelease={() => handleRelease(d)} />
              {showThumbnails && (
                <tr className="border-b border-surface-700 last:border-0 bg-surface-900/50">
                  <td colSpan={COL_COUNT} className="px-4 py-3">
                    <ThumbnailCell display={d} tick={thumbTick} thumbnailInterval={thumbnailInterval} />
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  )
}
