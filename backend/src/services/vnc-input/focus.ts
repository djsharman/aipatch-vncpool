import { execFile } from 'child_process'
import { promisify } from 'util'
import { getDbusAddress } from '../xvfb.js'

const execFileAsync = promisify(execFile)

export function env(displayNumber: number): Record<string, string | undefined> {
  const e: Record<string, string | undefined> = { ...process.env, DISPLAY: `:${displayNumber}` }
  const dbusAddr = getDbusAddress(displayNumber)
  if (dbusAddr) e.DBUS_SESSION_BUS_ADDRESS = dbusAddr
  return e
}

export const delay = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

async function runWmctrlList(e: Record<string, string | undefined>): Promise<string> {
  try {
    const result = await execFileAsync('wmctrl', ['-l'], { env: e })
    return result.stdout
  } catch (_e) {
    return ''
  }
}

function parseWindowIds(stdout: string): string[] {
  const ids: string[] = []
  for (const line of stdout.split('\n')) {
    const tokens = line.split(' ').filter(Boolean)
    if (tokens.length > 0) ids.push(tokens[0])
  }
  return ids
}

async function activateWindow(e: Record<string, string | undefined>, winId: string): Promise<boolean> {
  try {
    await execFileAsync('wmctrl', ['-i', '-a', winId], { env: e })
    return true
  } catch (_e) {
    return false
  }
}

/** Focus the topmost application window on the display via wmctrl */
export async function focusWindow(displayNumber: number): Promise<void> {
  const e = env(displayNumber)
  const stdout = await runWmctrlList(e)
  const ids = parseWindowIds(stdout)
  if (ids.length === 0) return
  const ok = await activateWindow(e, ids[0])
  if (ok) await delay(200)
}
