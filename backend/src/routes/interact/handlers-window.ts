import type { FastifyReply } from 'fastify'
import { UUID_RE } from './util.js'
import { resolveBrowser, browserError } from './sessions.js'
import { getCdpTarget, withCdp, type CdpSendFn } from './cdp.js'

export async function handleWindowState(leaseId: string, pidQuery: string | undefined, reply: FastifyReply) {
  const pid = pidQuery ? parseInt(pidQuery, 10) : undefined
  if (!UUID_RE.test(leaseId)) return reply.code(400).send({ error: 'Invalid leaseId' })
  const browser = resolveBrowser(leaseId, pid)
  if (!browser) return reply.code(400).send({ error: browserError(leaseId, pid) })
  try {
    const wsUrl = await getCdpTarget(browser.debugPort)
    let result: unknown
    await withCdp(wsUrl, async (send) => { result = await send('Browser.getWindowForTarget', {}) })
    const { windowId, bounds } = result as { windowId: number; bounds: { width: number; height: number; left: number; top: number; windowState: string } }
    return reply.code(200).send({ ok: true, windowId, ...bounds })
  } catch (err) {
    return reply.code(500).send({ error: 'window-state failed', details: String(err) })
  }
}

export interface ResizeBody { leaseId: string; width?: number; height?: number; state?: 'normal' | 'maximized' | 'minimized' | 'fullscreen'; pid?: number }

async function applyResize(send: CdpSendFn, body: ResizeBody) {
  const { width, height, state } = body
  const info = await send('Browser.getWindowForTarget', {}) as { windowId: number; bounds: { windowState: string } }
  const windowId = info.windowId
  if (state && width === undefined && height === undefined) {
    await send('Browser.setWindowBounds', { windowId, bounds: { windowState: state } })
    return
  }
  if (width !== undefined && height !== undefined) {
    if (info.bounds.windowState !== 'normal') {
      await send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } })
      await new Promise(r => setTimeout(r, 150))
    }
    await send('Browser.setWindowBounds', { windowId, bounds: { width, height, windowState: state ?? 'normal' } })
    return
  }
  throw new Error('Provide both width and height, or only state')
}

export async function handleResize(body: ResizeBody, reply: FastifyReply) {
  const { leaseId, width, height, state, pid } = body
  if (!UUID_RE.test(leaseId)) return reply.code(400).send({ error: 'Invalid leaseId' })
  const browser = resolveBrowser(leaseId, pid)
  if (!browser) return reply.code(400).send({ error: browserError(leaseId, pid) })
  if (width === undefined && height === undefined && state === undefined) {
    return reply.code(400).send({ error: 'Provide width+height, state, or both' })
  }
  try {
    const wsUrl = await getCdpTarget(browser.debugPort)
    await withCdp(wsUrl, async (send) => { await applyResize(send, body) })
    return reply.code(200).send({ ok: true, width, height, state })
  } catch (err) {
    return reply.code(500).send({ error: 'resize failed', details: String(err) })
  }
}
