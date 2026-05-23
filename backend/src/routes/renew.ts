import type { FastifyInstance } from 'fastify'
import { getPool } from '../db/client.js'

export default async function renewRoute(fastify: FastifyInstance) {
  fastify.post<{ Body: { leaseId: string } }>('/api/renew', {
    schema: {
      body: {
        type: 'object',
        required: ['leaseId'],
        properties: { leaseId: { type: 'string' } },
      },
    },
  }, async (request, reply) => {
    const { leaseId } = request.body
    const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
    if (!UUID_RE.test(leaseId)) {
      return reply.code(404).send({ error: 'Lease not found' })
    }
    const db = getPool()
    const ttlMinutes = parseInt(process.env.TTL_MINUTES ?? '30')

    const newExpiry = new Date(Date.now() + ttlMinutes * 60 * 1000)

    const { rows } = await db.query(
      `UPDATE displays
       SET expires_at = $1
       WHERE lease_id = $2
       RETURNING *`,
      [newExpiry, leaseId]
    )

    if (rows.length === 0) {
      const { rows: archived } = await db.query(
        'SELECT 1 FROM displays_archive WHERE lease_id = $1',
        [leaseId]
      )
      if (archived.length > 0) {
        return reply.code(410).send({ error: 'Lease already released or expired' })
      }
      return reply.code(404).send({ error: 'Lease not found' })
    }

    return reply.code(200).send({ expiresAt: newExpiry.toISOString() })
  })
}
