import { spawn as spawnProcess, execFileSync } from 'child_process'
import type { ChildProcess } from 'child_process'
import type { Writable } from 'stream'
import { parseResolution, resolution } from './util.js'

const uinputHelpers = new Map<number, { proc: ChildProcess; pid: number; stdin: Writable }>()

export function getUinputStdin(displayNumber: number): Writable | null {
  return uinputHelpers.get(displayNumber)?.stdin ?? null
}

let uinputAvailable: boolean | null = null
export function checkUinput(): boolean {
  if (uinputAvailable !== null) return uinputAvailable
  try {
    execFileSync('test', ['-w', '/dev/uinput'])
    uinputAvailable = true
  } catch (_e) {
    uinputAvailable = false
    console.warn('[display] /dev/uinput not available — falling back to xdotool for clicks')
  }
  return uinputAvailable
}

export function spawnUinputHelper(displayNumber: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const { width, height } = parseResolution(resolution())
    const proc = spawnProcess('uinput-helper', [
      `vncpool-${displayNumber}`, String(width), String(height),
    ], { stdio: ['pipe', 'pipe', 'pipe'] })

    let devicePath = ''
    let stderr = ''

    proc.stdout!.on('data', (chunk: Buffer) => {
      devicePath += chunk.toString()
      const line = devicePath.trim()
      if (line.startsWith('/dev/input/')) {
        uinputHelpers.set(displayNumber, { proc, pid: proc.pid!, stdin: proc.stdin! })
        resolve(line)
      }
    })

    proc.stderr!.on('data', (chunk: Buffer) => { stderr += chunk.toString() })

    proc.on('error', (err) => reject(err))
    proc.on('exit', (code) => {
      console.log(`[display] uinput-helper for :${displayNumber} exited with code ${code}`)
      if (!devicePath.trim().startsWith('/dev/input/')) {
        reject(new Error(`uinput-helper exited with code ${code}: ${stderr.trim()}`))
      }
    })

    setTimeout(() => {
      if (!devicePath.trim().startsWith('/dev/input/')) {
        proc.kill('SIGTERM')
        reject(new Error('uinput-helper timed out'))
      }
    }, 3000)
  })
}

export function killUinputHelper(displayNumber: number): void {
  const helper = uinputHelpers.get(displayNumber)
  if (!helper) return
  uinputHelpers.delete(displayNumber)
  try { process.kill(helper.pid, 'SIGTERM') } catch { /* already dead */ }
}
