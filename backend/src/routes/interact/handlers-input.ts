import type { FastifyReply } from 'fastify'
import { vncClick, vncClickMulti, vncDrag, vncScroll, vncKey, vncType, vncTypeClipboard } from '../../services/vnc-input.js'
import { getDisplay } from './util.js'
import { resolveBrowser, browserError } from './sessions.js'
import { cdpClick, cdpType } from './cdp.js'

export interface ClickBody { leaseId: string; x: number; y: number; button?: number; clickCount?: number; method?: 'vnc' | 'cdp'; pid?: number }

export async function handleClick(body: ClickBody, reply: FastifyReply) {
  const { leaseId, x, y, button = 1, clickCount = 1, method = 'vnc', pid } = body
  const displayNumber = await getDisplay(leaseId)
  if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })

  try {
    if (method === 'cdp') {
      const browser = resolveBrowser(leaseId, pid)
      if (!browser) return reply.code(400).send({ error: browserError(leaseId, pid) })
      await cdpClick(browser, x, y, button, clickCount)
    } else if (clickCount > 1) {
      await vncClickMulti(displayNumber, x, y, button, clickCount)
    } else {
      await vncClick(displayNumber, x, y, button)
    }
    return reply.code(200).send({ ok: true, method })
  } catch (err) {
    return reply.code(500).send({ error: 'click failed', details: String(err) })
  }
}

export interface TypeBody { leaseId: string; text: string; method?: 'cdp' | 'clipboard' | 'type' | 'vnc'; pasteKey?: string; pid?: number }

export async function handleType(body: TypeBody, reply: FastifyReply) {
  const { leaseId, text, pasteKey, pid } = body
  const displayNumber = await getDisplay(leaseId)
  if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })

  const browser = resolveBrowser(leaseId, pid)
  const method = body.method ?? (browser ? 'cdp' : 'clipboard')

  try {
    if (method === 'cdp') {
      if (!browser) return reply.code(400).send({ error: browserError(leaseId, pid) })
      await cdpType(browser.debugPort, text)
    } else if (method === 'clipboard') {
      await vncTypeClipboard(displayNumber, text, pasteKey)
    } else {
      await vncType(displayNumber, text)
    }
    return reply.code(200).send({ ok: true, method })
  } catch (err) {
    return reply.code(500).send({ error: 'type failed', details: String(err) })
  }
}

export interface KeyBody { leaseId: string; key: string }

export async function handleKey(body: KeyBody, reply: FastifyReply) {
  const { leaseId, key } = body
  const displayNumber = await getDisplay(leaseId)
  if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })
  try {
    await vncKey(displayNumber, key)
    return reply.code(200).send({ ok: true })
  } catch (err) {
    return reply.code(500).send({ error: 'key failed', details: String(err) })
  }
}

export interface DragBody { leaseId: string; x1: number; y1: number; x2: number; y2: number; durationMs?: number }

export async function handleDrag(body: DragBody, reply: FastifyReply) {
  const { leaseId, x1, y1, x2, y2, durationMs = 300 } = body
  const displayNumber = await getDisplay(leaseId)
  if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })
  try {
    await vncDrag(displayNumber, x1, y1, x2, y2, durationMs)
    return reply.code(200).send({ ok: true, method: 'vnc' })
  } catch (err) {
    return reply.code(500).send({ error: 'drag failed', details: String(err) })
  }
}

export interface ScrollBody { leaseId: string; x: number; y: number; direction: 'up' | 'down'; clicks?: number }

export async function handleScroll(body: ScrollBody, reply: FastifyReply) {
  const { leaseId, x, y, direction, clicks = 3 } = body
  const displayNumber = await getDisplay(leaseId)
  if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })
  try {
    await vncScroll(displayNumber, x, y, direction, clicks)
    return reply.code(200).send({ ok: true, method: 'vnc' })
  } catch (err) {
    return reply.code(500).send({ error: 'scroll failed', details: String(err) })
  }
}
