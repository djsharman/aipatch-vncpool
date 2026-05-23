import type { FastifyInstance } from 'fastify'
import { getPool } from '../db/client.js'
import { killXvfb, killPulseAudio } from '../services/xvfb.js'
import { cleanupBrowser, cleanupApp } from './interact.js'
import { cleanupAudio } from './audio.js'
import { cleanupVncInput } from '../services/vnc-input.js'
import { notifyChange } from '../events.js'

export default async function releaseRoute(fastify: FastifyInstance) {
  fastify.post<{ Body: { leaseId: string } }>('/api/release', {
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

    const { rows } = await db.query(
      'SELECT * FROM displays WHERE lease_id = $1',
      [leaseId]
    )

    if (rows.length === 0) {
      // Check archive
      const { rows: archived } = await db.query(
        'SELECT 1 FROM displays_archive WHERE lease_id = $1',
        [leaseId]
      )
      if (archived.length > 0) {
        return reply.code(410).send({ error: 'Lease already released or expired' })
      }
      return reply.code(404).send({ error: 'Lease not found' })
    }

    const display = rows[0]
    cleanupBrowser(leaseId)
    cleanupApp(leaseId)
    cleanupAudio(leaseId)
    cleanupVncInput(display.display_number)
    if (display.pulse_pid) await killPulseAudio(display.pulse_pid, display.display_number)
    await killXvfb(display.pid, display.display_number, display.vnc_pid)

    await db.query(
      `INSERT INTO displays_archive
         (display_number, pid, lease_id, checked_out_at, expires_at, reason)
       VALUES ($1, $2, $3, $4, $5, 'released')`,
      [display.display_number, display.pid, display.lease_id, display.checked_out_at, display.expires_at]
    )
    await db.query('DELETE FROM displays WHERE id = $1', [display.id])

    fastify.log.info(`[release] :${display.display_number} PID=${display.pid} lease=${leaseId}`)
    notifyChange()

    return reply.code(200).send({ ok: true })
  })
}
