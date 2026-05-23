import type { FastifyInstance } from 'fastify'
import { existsSync } from 'fs'
import { getPool } from '../db/client.js'

export default async function validateRoute(fastify: FastifyInstance) {
  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

  fastify.get<{ Params: { leaseId: string } }>('/api/validate/:leaseId', async (request, reply) => {
    const { leaseId } = request.params
    if (!UUID_RE.test(leaseId)) {
      return reply.code(410).send({ valid: false, reason: 'not_found' })
    }
    const db = getPool()

    const { rows } = await db.query(
      'SELECT * FROM displays WHERE lease_id = $1',
      [leaseId]
    )

    if (rows.length > 0) {
      const display = rows[0]
      const socketPath = `/tmp/.X11-unix/X${display.display_number}`
      const socketAlive = existsSync(socketPath)
      return reply.code(200).send({
        valid: true,
        display: `:${display.display_number}`,
        expiresAt: display.expires_at,
        socketAlive,
        warning: socketAlive ? undefined : 'X socket not found — display may still be starting up',
      })
    }

    const { rows: archived } = await db.query(
      'SELECT reason FROM displays_archive WHERE lease_id = $1',
      [leaseId]
    )

    if (archived.length > 0) {
      return reply.code(410).send({
        valid: false,
        reason: archived[0].reason,
      })
    }

    return reply.code(410).send({ valid: false, reason: 'not_found' })
  })
}
