import { getPool } from '../db/client.js'
import { isAlive, cleanupXLockFiles } from './xvfb.js'
import type { Display } from '../types/index.js'

export async function runRecovery(): Promise<{ adopted: number; cleaned: number }> {
  const db = getPool()
  const { rows } = await db.query<Display>('SELECT * FROM displays')

  let adopted = 0
  let cleaned = 0

  for (const display of rows) {
    if (isAlive(display.pid)) {
      adopted++
      console.log(`[recovery] adopted display :${display.display_number} (PID ${display.pid})`)
    } else {
      // Kill x11vnc if it's still running (Xvfb is dead but x11vnc may linger)
      if (display.vnc_pid && isAlive(display.vnc_pid)) {
        try { process.kill(display.vnc_pid, 'SIGKILL') } catch { /* already dead */ }
      }
      await db.query(
        `INSERT INTO displays_archive
           (display_number, pid, lease_id, checked_out_at, expires_at, reason)
         SELECT display_number, pid, lease_id, checked_out_at, expires_at, 'restart_cleanup'
         FROM displays WHERE id = $1`,
        [display.id]
      )
      await db.query('DELETE FROM displays WHERE id = $1', [display.id])
      cleaned++
      console.log(`[recovery] cleaned dead display :${display.display_number} (PID ${display.pid})`)
    }
  }

  console.log(`[recovery] done — ${adopted} adopted, ${cleaned} cleaned`)
  return { adopted, cleaned }
}
