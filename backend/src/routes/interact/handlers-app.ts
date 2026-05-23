import type { FastifyInstance, FastifyReply } from 'fastify'
import { execFile, spawn } from 'child_process'
import { promisify } from 'util'
import { getDbusAddress } from '../../services/xvfb.js'
import { UUID_RE, getDisplay, validateAppPath } from './util.js'
import { appSessions, cleanupApp } from './sessions.js'

const execFileAsync = promisify(execFile)

export interface FindWindowBody { leaseId: string; titleMatch?: string; classMatch?: string; focus?: boolean }

export async function handleFindWindow(body: FindWindowBody, reply: FastifyReply) {
  const { leaseId, titleMatch, classMatch, focus = true } = body
  if ((!titleMatch && !classMatch) || (titleMatch && classMatch)) {
    return reply.code(400).send({ error: 'Provide exactly one of titleMatch or classMatch' })
  }
  const displayNumber = await getDisplay(leaseId)
  if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })

  const env = { ...process.env, DISPLAY: `:${displayNumber}` }
  const searchArg = titleMatch ? '--name' : '--class'
  const searchVal = (titleMatch ?? classMatch)!

  try {
    const { stdout } = await execFileAsync('xdotool', ['search', '--sync', '--onlyvisible', searchArg, searchVal], { env })
    const windowIds = stdout.trim().split('\n').filter(Boolean)
    if (windowIds.length === 0) return reply.code(404).send({ error: 'No matching window found' })
    const windowId = windowIds[0]
    if (focus) await execFileAsync('xdotool', ['windowfocus', '--sync', windowId], { env })
    return reply.code(200).send({ ok: true, windowId, focused: focus })
  } catch {
    return reply.code(404).send({ error: 'No matching window found' })
  }
}

async function findAndFocusWindow(env: Record<string, string | undefined>, waitForWindow: string): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync('xdotool', ['search', '--sync', '--onlyvisible', '--name', waitForWindow], { env, timeout: 15000 })
    const ids = stdout.trim().split('\n').filter(Boolean)
    if (ids.length === 0) return undefined
    const windowId = ids[0]
    await execFileAsync('xdotool', ['windowfocus', '--sync', windowId], { env })
    return windowId
  } catch {
    return undefined
  }
}

export interface LaunchAppBody { leaseId: string; binary: string; args?: string[]; env?: Record<string, string>; waitForWindow?: string }

export async function handleLaunchApp(fastify: FastifyInstance, body: LaunchAppBody, reply: FastifyReply) {
  const { leaseId, binary, args = [], env: extraEnv = {}, waitForWindow } = body
  if (!UUID_RE.test(leaseId)) return reply.code(400).send({ error: 'Invalid leaseId' })
  const displayNumber = await getDisplay(leaseId)
  if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })

  const resolved = validateAppPath(binary)
  if (!resolved) return reply.code(403).send({ error: 'Binary must be inside /vncPoolApps/' })

  cleanupApp(leaseId)

  const appEnv: Record<string, string | undefined> = { ...process.env, DISPLAY: `:${displayNumber}`, ...extraEnv }
  const dbusAddr = getDbusAddress(displayNumber)
  if (dbusAddr) appEnv.DBUS_SESSION_BUS_ADDRESS = dbusAddr
  // Path is already restricted to /vncPoolApps/ by validateAppPath() above; args is an array (no shell).
  // nosemgrep: javascript.lang.security.detect-child-process.detect-child-process
  const child = spawn(resolved, args, { env: appEnv, detached: true, stdio: 'ignore' })
  child.on('error', (err) => fastify.log.error(`[launch-app] spawn failed: ${err}`))
  child.unref()
  appSessions.set(leaseId, { pid: child.pid!, binary: resolved })

  const windowId = waitForWindow ? await findAndFocusWindow(appEnv, waitForWindow) : undefined
  return reply.code(200).send({ ok: true, pid: child.pid, binary: resolved, windowId })
}

export async function handleKillApp(body: { leaseId: string }, reply: FastifyReply) {
  const { leaseId } = body
  if (!UUID_RE.test(leaseId)) return reply.code(400).send({ error: 'Invalid leaseId' })
  const session = appSessions.get(leaseId)
  if (!session) return reply.code(404).send({ error: 'No app running for this lease' })
  cleanupApp(leaseId)
  return reply.code(200).send({ ok: true })
}
