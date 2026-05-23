import { spawn as spawnProcess, execFileSync } from 'child_process'
import { readFileSync } from 'fs'
import { resolution, isAlive, cleanupXLockFiles } from './util.js'
import { checkUinput, spawnUinputHelper, killUinputHelper } from './uinput.js'
import { generateXorgConfig } from './xorg-config.js'

function cleanupStaleDisplay(displayNumber: number): void {
  const lockFile = `/tmp/.X${displayNumber}-lock`
  try {
    const pid = parseInt(readFileSync(lockFile, 'utf8').trim())
    if (pid > 0 && isAlive(pid)) {
      console.log(`[display] killing stale Xorg :${displayNumber} (PID ${pid})`)
      try { process.kill(pid, 'SIGKILL') } catch { /* already dead */ }
    }
  } catch { /* lock file doesn't exist */ }

  const vncPort = 5900 + displayNumber
  try {
    const pids = execFileSync('lsof', ['-ti', `:${vncPort}`], { encoding: 'utf8', timeout: 2000 }).trim()
    for (const p of pids.split('\n').filter(Boolean)) {
      const pid = parseInt(p)
      if (pid > 0) {
        console.log(`[display] killing stale process on port ${vncPort} (PID ${pid})`)
        try { process.kill(pid, 'SIGKILL') } catch { /* already dead */ }
      }
    }
  } catch { /* nothing listening */ }

  cleanupXLockFiles(displayNumber)
}

async function spawnXorgDummy(displayNumber: number): Promise<number> {
  const devicePath = await spawnUinputHelper(displayNumber)
  console.log(`[display] :${displayNumber} uinput device: ${devicePath}`)
  const configPath = generateXorgConfig(displayNumber, devicePath)

  return new Promise((resolve, reject) => {
    const proc = spawnProcess('Xorg', [
      `:${displayNumber}`, '-config', configPath,
      '-noreset', '-nolisten', 'tcp', '-novtswitch', '-sharevts',
      '-logfile', `/tmp/xorg-${displayNumber}.log`,
      '+extension', 'GLX', '+extension', 'RENDER',
    ], { detached: true, stdio: ['ignore', 'pipe', 'pipe'] })

    let xorgStderr = ''
    proc.stderr!.on('data', (chunk: Buffer) => { xorgStderr += chunk.toString() })
    proc.stdout!.on('data', () => {})
    proc.unref()

    const timer = setTimeout(() => {
      try { execFileSync('chmod', ['777', `/tmp/.X11-unix/X${displayNumber}`]) } catch { /* not yet */ }
      resolve(proc.pid!)
    }, 500)

    proc.on('error', (err) => { clearTimeout(timer); killUinputHelper(displayNumber); reject(err) })
    proc.on('exit', (code) => {
      clearTimeout(timer)
      console.error(`[display] Xorg :${displayNumber} exited with code ${code}: ${xorgStderr.trim()}`)
      killUinputHelper(displayNumber)
      reject(new Error(`Xorg exited immediately with code ${code}: ${xorgStderr.trim()}`))
    })
  })
}

function spawnXvfbLegacy(displayNumber: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const proc = spawnProcess('Xvfb', [
      `:${displayNumber}`, '-screen', '0', resolution(),
      '-ac', '+extension', 'GLX', '+render', '-noreset',
    ], { detached: true, stdio: 'ignore' })

    proc.unref()

    const timer = setTimeout(() => {
      try { execFileSync('chmod', ['777', `/tmp/.X11-unix/X${displayNumber}`]) } catch { /* not yet */ }
      resolve(proc.pid!)
    }, 300)

    proc.on('error', (err) => { clearTimeout(timer); reject(err) })
    proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`Xvfb exited immediately with code ${code}`)) })
  })
}

export function spawnXvfb(displayNumber: number): Promise<number> {
  cleanupStaleDisplay(displayNumber)
  if (checkUinput()) return spawnXorgDummy(displayNumber)
  return spawnXvfbLegacy(displayNumber)
}
