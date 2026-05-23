import { spawn as spawnProcess } from 'child_process'
import { unlinkSync, mkdirSync, rmSync } from 'fs'
import { isAlive, cleanupXLockFiles } from './util.js'
import { getDbusAddress, killDbusSession } from './dbus.js'
import { killUinputHelper } from './uinput.js'

export function spawnWm(displayNumber: number): void {
  const dbusAddr = getDbusAddress(displayNumber)
  const wmEnv: Record<string, string | undefined> = {
    ...process.env,
    DISPLAY: `:${displayNumber}`,
    HOME: '/home/vncuser',
    USER: 'vncuser',
    LOGNAME: 'vncuser',
  }
  if (dbusAddr) wmEnv.DBUS_SESSION_BUS_ADDRESS = dbusAddr

  const cmd = dbusAddr ? '/home/vncuser/.fluxbox/startup.sh' : 'dbus-launch'
  const args = dbusAddr ? [] : ['/home/vncuser/.fluxbox/startup.sh']

  const proc = spawnProcess(cmd, args, {
    detached: true, stdio: 'ignore', uid: 1001, gid: 1001, env: wmEnv,
  })
  proc.unref()
}

export function spawnX11vnc(displayNumber: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const proc = spawnProcess('x11vnc', [
      '-display', `:${displayNumber}`, '-forever', '-nopw', '-quiet',
      '-rfbport', String(5900 + displayNumber), '-cursor', 'arrow',
    ], { detached: true, stdio: 'ignore' })

    proc.unref()
    const timer = setTimeout(() => resolve(proc.pid!), 300)

    proc.on('error', (err) => { clearTimeout(timer); reject(err) })
    proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`x11vnc exited immediately with code ${code}`)) })
  })
}

export function spawnPulseAudio(displayNumber: number): Promise<number> {
  const runtimeDir = `/tmp/pulse-${displayNumber}`
  return new Promise((resolve, reject) => {
    try { mkdirSync(runtimeDir, { recursive: true }) } catch { /* exists */ }

    const proc = spawnProcess('pulseaudio', [
      '--daemonize=no', '--exit-idle-time=-1',
      '--load=module-null-sink sink_name=virtual_out sink_properties=device.description=VirtualOutput',
      '--load=module-always-sink',
    ], {
      detached: true, stdio: 'ignore',
      env: {
        ...process.env,
        DISPLAY: `:${displayNumber}`,
        PULSE_RUNTIME_PATH: runtimeDir,
        XDG_RUNTIME_DIR: runtimeDir,
      },
    })

    proc.unref()
    const timer = setTimeout(() => resolve(proc.pid!), 500)

    proc.on('error', (err) => { clearTimeout(timer); reject(err) })
    proc.on('exit', (code) => { clearTimeout(timer); reject(new Error(`PulseAudio exited immediately with code ${code}`)) })
  })
}

export async function killPulseAudio(pid: number, displayNumber: number): Promise<void> {
  try {
    process.kill(pid, 'SIGTERM')
    await new Promise<void>((resolve) => setTimeout(resolve, 500))
    if (isAlive(pid)) process.kill(pid, 'SIGKILL')
  } catch { /* already dead */ }

  try { rmSync(`/tmp/pulse-${displayNumber}`, { recursive: true, force: true }) } catch { /* already gone */ }
}

async function killProcessGracefully(pid: number): Promise<void> {
  try {
    process.kill(pid, 'SIGTERM')
    await new Promise<void>((resolve) => {
      const deadline = setTimeout(() => {
        try { process.kill(pid, 'SIGKILL') } catch { /* already dead */ }
        resolve()
      }, 2000)
      const check = setInterval(() => {
        if (!isAlive(pid)) {
          clearInterval(check)
          clearTimeout(deadline)
          resolve()
        }
      }, 100)
    })
  } catch { /* Process already gone */ }
}

export async function killXvfb(pid: number, displayNumber?: number, vncPid?: number | null): Promise<void> {
  if (vncPid) {
    try {
      process.kill(vncPid, 'SIGTERM')
      await new Promise<void>((resolve) => setTimeout(resolve, 500))
      if (isAlive(vncPid)) process.kill(vncPid, 'SIGKILL')
    } catch { /* already dead */ }
  }

  await killProcessGracefully(pid)

  if (displayNumber !== undefined) {
    killUinputHelper(displayNumber)
    killDbusSession(displayNumber)
    cleanupXLockFiles(displayNumber)
    try { unlinkSync(`/tmp/xorg-${displayNumber}.conf`) } catch { /* gone */ }
    try { unlinkSync(`/tmp/xorg-${displayNumber}.log`) } catch { /* gone */ }
  }
}
