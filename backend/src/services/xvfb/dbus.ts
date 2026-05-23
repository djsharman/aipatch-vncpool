import { spawn as spawnProcess } from 'child_process'
import type { ChildProcess } from 'child_process'

const dbusSessions = new Map<number, { proc: ChildProcess; pid: number; address: string }>()

export function getDbusAddress(displayNumber: number): string | null {
  return dbusSessions.get(displayNumber)?.address ?? null
}

export function spawnDbusSession(displayNumber: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const proc = spawnProcess('dbus-daemon', [
      '--session', '--print-address', '--nofork',
    ], {
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, DISPLAY: `:${displayNumber}` },
    })

    let stdout = ''

    proc.stdout!.on('data', (chunk: Buffer) => {
      stdout += chunk.toString()
      const address = stdout.trim()
      if (address.startsWith('unix:')) {
        dbusSessions.set(displayNumber, { proc, pid: proc.pid!, address })
        resolve(address)
      }
    })

    proc.on('error', (err) => reject(err))
    proc.on('exit', (code) => {
      dbusSessions.delete(displayNumber)
      if (!stdout.trim().startsWith('unix:')) {
        reject(new Error(`dbus-daemon exited with code ${code}`))
      }
    })

    setTimeout(() => {
      if (!stdout.trim().startsWith('unix:')) {
        proc.kill('SIGTERM')
        reject(new Error('dbus-daemon timed out'))
      }
    }, 3000)
  })
}

export function killDbusSession(displayNumber: number): void {
  const session = dbusSessions.get(displayNumber)
  if (!session) return
  dbusSessions.delete(displayNumber)
  try { process.kill(session.pid, 'SIGTERM') } catch { /* already dead */ }
}
