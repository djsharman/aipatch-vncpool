import type { FastifyInstance } from 'fastify'
import { getPool } from '../db/client.js'
import { ocrLocate } from '../services/ocr.js'

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function getDisplay(leaseId: string): Promise<number | null> {
  if (!UUID_RE.test(leaseId)) return null
  const db = getPool()
  const { rows } = await db.query('SELECT display_number FROM displays WHERE lease_id = $1', [leaseId])
  return rows.length > 0 ? rows[0].display_number : null
}

export default async function inspectRoute(fastify: FastifyInstance) {
  // ── OCR Locate ───────────────────────────────────────────────────────────

  fastify.post<{
    Body: { leaseId: string; query?: string; matchMode?: 'exact' | 'contains' | 'all' }
  }>('/api/interact/ocr-locate', async (request, reply) => {
    const { leaseId, query, matchMode = 'exact' } = request.body
    const displayNumber = await getDisplay(leaseId)
    if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })

    if (matchMode !== 'all' && !query) {
      return reply.code(400).send({ error: 'query is required unless matchMode is "all"' })
    }

    try {
      const matches = await ocrLocate(displayNumber, query ?? null, matchMode)
      return reply.code(200).send({ ok: true, matches })
    } catch (err) {
      return reply.code(500).send({ error: 'OCR failed', details: String(err) })
    }
  })
}
