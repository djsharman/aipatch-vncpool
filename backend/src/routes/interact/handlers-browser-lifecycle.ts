import type { FastifyInstance, FastifyReply } from 'fastify'
import { execFile, spawn } from 'child_process'
import { promisify } from 'util'
import { mkdirSync, rmSync, writeFileSync } from 'fs'
import { waitForCdpReady } from '../../services/cdp.js'
import { UUID_RE, getDisplay, findFreePort } from './util.js'
import { browserSessions } from './sessions.js'

const execFileAsync = promisify(execFile)

function seedBrowserPrefs(userDataDir: string) {
  mkdirSync(`${userDataDir}/Default`, { recursive: true })
  writeFileSync(`${userDataDir}/Default/Preferences`, JSON.stringify({
    credentials_enable_service: false,
    profile: { password_manager_enabled: false },
  }))
}

function spawnBrowser(browserBin: string, debugPort: number, userDataDir: string, url: string, displayNumber: number) {
  const args = [
    '--no-sandbox', '--test-type', '--disable-gpu', '--disable-dev-shm-usage',
    '--no-first-run', '--start-maximized',
    `--remote-debugging-port=${debugPort}`, '--remote-allow-origins=*',
    `--user-data-dir=${userDataDir}`,
    '--disable-save-password-bubble', '--disable-features=PasswordCheck',
    '--no-default-browser-check', '--disk-cache-size=0',
    url,
  ]
  // browserBin is hardcoded by handleLaunchBrowser to 'chromium' or 'brave-browser' — never user-derived.
  // nosemgrep: javascript.lang.security.detect-child-process.detect-child-process
  return spawn(browserBin, args, { env: { ...process.env, DISPLAY: `:${displayNumber}` }, detached: true, stdio: 'ignore' })
}

export interface LaunchBrowserBody { leaseId: string; url: string; browser?: string; userDataDir?: string }

export async function handleLaunchBrowser(fastify: FastifyInstance, body: LaunchBrowserBody, reply: FastifyReply) {
  const { leaseId, url, browser, userDataDir: customDataDir } = body
  const displayNumber = await getDisplay(leaseId)
  if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })

  const debugPort = await findFreePort(9222)
  const userDataDir = customDataDir ?? `/tmp/chrome-${displayNumber}-${Date.now()}`
  seedBrowserPrefs(userDataDir)

  const browserBin = browser === 'brave' ? 'brave-browser' : 'chromium'
  const child = spawnBrowser(browserBin, debugPort, userDataDir, url, displayNumber)
  child.on('error', (err) => fastify.log.error(`[browser] spawn failed: ${err}`))
  child.unref()

  let leaseMap = browserSessions.get(leaseId)
  if (!leaseMap) { leaseMap = new Map(); browserSessions.set(leaseId, leaseMap) }
  leaseMap.set(child.pid!, { debugPort, pid: child.pid!, userDataDir })

  try { await waitForCdpReady(debugPort, true) } catch (e) {
    fastify.log.warn(`[browser] CDP readiness wait failed: ${e}`)
  }

  return reply.code(200).send({ ok: true, pid: child.pid!, debugPort, userDataDir })
}

export async function handleCloseBrowser(body: { leaseId: string; pid: number }, reply: FastifyReply) {
  const { leaseId, pid } = body
  if (!UUID_RE.test(leaseId)) return reply.code(400).send({ error: 'Invalid leaseId' })
  const sessions = browserSessions.get(leaseId)
  if (!sessions) return reply.code(404).send({ error: 'No browsers active for this lease' })
  const session = sessions.get(pid)
  if (!session) return reply.code(404).send({ error: `No browser with pid ${pid} for this lease` })

  sessions.delete(pid)
  if (sessions.size === 0) browserSessions.delete(leaseId)
  try { process.kill(session.pid, 'SIGTERM') } catch { /* already dead */ }
  try { rmSync(session.userDataDir, { recursive: true, force: true }) } catch { /* already gone */ }
  return reply.code(200).send({ ok: true })
}

export async function handleFocusBrowser(body: { leaseId: string; pid: number }, reply: FastifyReply) {
  const { leaseId, pid } = body
  if (!UUID_RE.test(leaseId)) return reply.code(400).send({ error: 'Invalid leaseId' })
  const displayNumber = await getDisplay(leaseId)
  if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })
  const sessions = browserSessions.get(leaseId)
  const session = sessions?.get(pid)
  if (!session) return reply.code(404).send({ error: `No browser with pid ${pid} for this lease` })

  const env = { ...process.env, DISPLAY: `:${displayNumber}` }
  try {
    const { stdout } = await execFileAsync('xdotool', ['search', '--pid', String(pid), '--onlyvisible'], { env })
    const windowIds = stdout.trim().split('\n').filter(Boolean)
    if (windowIds.length === 0) return reply.code(404).send({ error: 'No visible window found for this browser' })
    await execFileAsync('xdotool', ['windowactivate', '--sync', windowIds[0]], { env })
    return reply.code(200).send({ ok: true, windowId: windowIds[0] })
  } catch (err) {
    return reply.code(500).send({ error: 'focus-browser failed', details: String(err) })
  }
}
