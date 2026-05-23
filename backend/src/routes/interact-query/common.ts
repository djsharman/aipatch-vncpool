import type { FastifyReply } from 'fastify'
import { resolveBrowser, browserError } from '../interact.js'

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export type BrowserCtx = { debugPort: number }

export function validateLeaseAndBrowser(
  leaseId: string, pid: number | undefined, reply: FastifyReply,
): BrowserCtx | null {
  if (!UUID_RE.test(leaseId)) { reply.code(400).send({ error: 'Invalid leaseId' }); return null }
  const browser = resolveBrowser(leaseId, pid)
  if (!browser) { reply.code(400).send({ error: browserError(leaseId, pid) }); return null }
  return browser
}
