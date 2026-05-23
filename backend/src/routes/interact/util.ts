import { createServer } from 'net'
import { realpathSync } from 'fs'
import { getPool } from '../../db/client.js'

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const APPS_ROOT = '/vncPoolApps'

export function validateAppPath(binary: string): string | null {
  if (binary.includes('\0')) return null
  let resolved: string
  try { resolved = realpathSync(binary) } catch { return null }
  if (!resolved.startsWith(APPS_ROOT + '/')) return null
  return resolved
}

export function findFreePort(startPort: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = createServer()
    server.listen(startPort, '127.0.0.1', () => {
      const port = (server.address() as { port: number }).port
      server.close(() => resolve(port))
    })
    server.on('error', () => findFreePort(startPort + 1).then(resolve, reject))
  })
}

export async function getDisplay(leaseId: string): Promise<number | null> {
  if (!UUID_RE.test(leaseId)) return null
  const db = getPool()
  const { rows } = await db.query('SELECT display_number FROM displays WHERE lease_id = $1', [leaseId])
  return rows.length > 0 ? rows[0].display_number : null
}

function autoScreenshotName(): string {
  const now = new Date()
  const date = now.toISOString().slice(0, 10)
  const time = now.toTimeString().slice(0, 8).split(':').join('-')
  const rand = Math.random().toString(36).slice(2, 7)
  return `${date}_${time}_${rand}`
}

function sanitizeFilename(name: string): string {
  return name.replace(new RegExp('[^a-zA-Z0-9_-]', 'g'), '_')
}

export function screenshotPath(filename?: string): string {
  const name = filename ? sanitizeFilename(filename) : autoScreenshotName()
  const screenshotsDir = process.env.SCREENSHOTS_DIR ?? '/screenshots'
  return `${screenshotsDir}/${name}.png`
}
