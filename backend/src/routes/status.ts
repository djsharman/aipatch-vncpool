import type { FastifyInstance } from 'fastify'
import { getPool } from '../db/client.js'
import { lastSweeperRun } from '../services/sweeper.js'
import { authenticate } from '../middleware/authenticate.js'

export default async function statusRoute(fastify: FastifyInstance) {
  fastify.get('/api/status', { preHandler: authenticate }, async (_request, reply) => {
    const db = getPool()
    const maxConcurrent = parseInt(process.env.MAX_CONCURRENT ?? '20')

    const [activeRes, totalRes, archiveRes] = await Promise.all([
      db.query('SELECT * FROM displays ORDER BY checked_out_at DESC'),
      db.query<{ count: string }>('SELECT COUNT(*) as count FROM displays_archive'),
      db.query('SELECT * FROM displays_archive ORDER BY archived_at DESC LIMIT 20'),
    ])

    return reply.code(200).send({
      active: activeRes.rows.length,
      maxConcurrent,
      totalIssued: parseInt(totalRes.rows[0].count) + activeRes.rows.length,
      lastSweeperRun: lastSweeperRun?.toISOString() ?? null,
      displays: activeRes.rows.map((d) => ({
        id: d.id,
        display: `:${d.display_number}`,
        pid: d.pid,
        leaseId: d.lease_id,
        checkedOutAt: d.checked_out_at,
        expiresAt: d.expires_at,
        vncPort: 5900 + d.display_number,
        noExpiry: d.no_expiry ?? false,
      })),
      archive: archiveRes.rows.map((d) => ({
        id: d.id,
        display: `:${d.display_number}`,
        pid: d.pid,
        leaseId: d.lease_id,
        checkedOutAt: d.checked_out_at,
        expiresAt: d.expires_at,
        archivedAt: d.archived_at,
        reason: d.reason,
      })),
    })
  })
}
