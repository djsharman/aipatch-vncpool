import { getPool } from '../db/client.js'
import { killXvfb, killPulseAudio } from './xvfb.js'
import { cleanupBrowser, cleanupApp } from '../routes/interact.js'
import { cleanupVncInput } from './vnc-input.js'
import { notifyChange } from '../events.js'
import type { Display } from '../types/index.js'

export let lastSweeperRun: Date | null = null

export async function runSweep(): Promise<number> {
  const db = getPool()
  const { rows } = await db.query<Display>(
    `SELECT * FROM displays WHERE expires_at < NOW() AND no_expiry = FALSE`
  )

  for (const display of rows) {
    console.log(`[sweeper] expiring display :${display.display_number} (PID ${display.pid}, lease ${display.lease_id})`)
    cleanupBrowser(display.lease_id)
    cleanupApp(display.lease_id)
    cleanupVncInput(display.display_number)
    if (display.pulse_pid) await killPulseAudio(display.pulse_pid, display.display_number)
    await killXvfb(display.pid, display.display_number, display.vnc_pid)
    await db.query(
      `INSERT INTO displays_archive
         (display_number, pid, lease_id, checked_out_at, expires_at, reason)
       VALUES ($1, $2, $3, $4, $5, 'expired')`,
      [display.display_number, display.pid, display.lease_id, display.checked_out_at, display.expires_at]
    )
    await db.query('DELETE FROM displays WHERE id = $1', [display.id])
  }

  lastSweeperRun = new Date()
  if (rows.length > 0) {
    console.log(`[sweeper] expired ${rows.length} display(s)`)
    notifyChange()
  }
  return rows.length
}

export function startSweeper(): NodeJS.Timeout {
  const intervalMs = parseInt(process.env.SWEEPER_INTERVAL_SECONDS ?? '60') * 1000
  console.log(`[sweeper] starting, interval ${intervalMs / 1000}s`)
  return setInterval(runSweep, intervalMs)
}
