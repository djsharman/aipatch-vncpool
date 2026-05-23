import type { StatusResponse } from '../api/client'
import { StatsBar } from './StatsBar'
import { DisplayTable } from './DisplayTable'
import { ArchiveLog } from './ArchiveLog'
import { SectionTitle } from './Header'

function ThumbnailToggle({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-400">
      <span>Thumbnails</span>
      <button
        role="switch"
        aria-checked={on}
        onClick={() => onChange(!on)}
        className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
          on ? 'bg-brand-600' : 'bg-surface-600'
        }`}
      >
        <span className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
          on ? 'translate-x-4' : 'translate-x-1'
        }`} />
      </button>
    </label>
  )
}

function IntervalSelect({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <select
      value={value}
      onChange={e => onChange(Number(e.target.value))}
      className="rounded-lg border border-surface-600 bg-surface-800 px-2 py-1 text-xs text-slate-400 focus:outline-none focus:border-brand-600"
    >
      <option value={3_000}>3s</option>
      <option value={5_000}>5s</option>
      <option value={10_000}>10s</option>
      <option value={30_000}>30s</option>
      <option value={60_000}>60s</option>
    </select>
  )
}

interface DashboardSectionProps {
  status: StatusResponse
  showThumbnails: boolean
  setShowThumbnails: (v: boolean) => void
  thumbnailInterval: number
  setThumbnailInterval: (v: number) => void
  spinningUp: boolean
  onSpinUp: () => void
  onRefresh: () => void
}

export function DashboardSection(props: DashboardSectionProps) {
  const { status, showThumbnails, setShowThumbnails, thumbnailInterval, setThumbnailInterval, spinningUp, onSpinUp, onRefresh } = props
  return (
    <>
      <section>
        <SectionTitle>Overview</SectionTitle>
        <StatsBar status={status} />
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-1 text-sm font-semibold uppercase tracking-wider text-slate-400">
            Active Displays
            <span className="ml-2 rounded-full bg-surface-700 px-2 py-0.5 text-xs font-normal text-slate-400">
              {status.active}
            </span>
          </h2>
          <div className="flex items-center gap-3">
            <ThumbnailToggle on={showThumbnails} onChange={setShowThumbnails} />
            {showThumbnails && <IntervalSelect value={thumbnailInterval} onChange={setThumbnailInterval} />}
            <button
              onClick={onSpinUp}
              disabled={spinningUp}
              className="rounded-lg border border-brand-700/60 bg-brand-900/30 px-3 py-1.5 text-xs text-brand-400 transition-colors hover:bg-brand-800/40 hover:text-brand-300 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {spinningUp ? 'Spinning up…' : '+ Spin Up'}
            </button>
          </div>
        </div>
        <DisplayTable displays={status.displays} onRefresh={onRefresh} showThumbnails={showThumbnails} thumbnailInterval={thumbnailInterval} />
      </section>

      <section>
        <SectionTitle>
          Recent Archive
          <span className="ml-2 rounded-full bg-surface-700 px-2 py-0.5 text-xs font-normal text-slate-400">
            last 20
          </span>
        </SectionTitle>
        <ArchiveLog archive={status.archive} />
      </section>
    </>
  )
}
