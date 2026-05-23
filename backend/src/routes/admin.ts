import type { FastifyInstance, FastifyReply } from 'fastify'
import { v4 as uuidv4 } from 'uuid'
import { getPool, claimDisplayNumber } from '../db/client.js'
import { killXvfb, spawnXvfb, spawnWm, spawnX11vnc, spawnPulseAudio } from '../services/xvfb.js'
import { notifyChange } from '../events.js'
import { runSweep } from '../services/sweeper.js'
import { authenticate } from '../middleware/authenticate.js'

const ADMIN_LEASE_EXPIRES_AT = new Date('2099-01-01T00:00:00Z')

async function withinConcurrentLimit(maxConcurrent: number): Promise<boolean> {
  const db = getPool()
  const { rows } = await db.query<{ count: string }>('SELECT COUNT(*) as count FROM displays')
  return parseInt(rows[0].count) < maxConcurrent
}

async function spawnDisplayProcesses(
  fastify: FastifyInstance,
  displayNumber: number,
): Promise<{ pid: number; vncPid: number | null; pulsePid: number | null } | { error: string }> {
  let pid: number
  try {
    pid = await spawnXvfb(displayNumber)
  } catch (err) {
    return { error: String(err) }
  }
  spawnWm(displayNumber)
  let vncPid: number | null = null
  try { vncPid = await spawnX11vnc(displayNumber) } catch (err) {
    fastify.log.warn(`[admin] x11vnc failed to start for :${displayNumber}: ${err}`)
  }
  let pulsePid: number | null = null
  try { pulsePid = await spawnPulseAudio(displayNumber) } catch (err) {
    fastify.log.warn(`[admin] PulseAudio failed to start for :${displayNumber}: ${err}`)
  }
  return { pid, vncPid, pulsePid }
}

async function handleAdminCheckout(fastify: FastifyInstance, reply: FastifyReply) {
  const db = getPool()
  const maxConcurrent = parseInt(process.env.MAX_CONCURRENT ?? '20')

  if (!(await withinConcurrentLimit(maxConcurrent))) {
    return reply.code(503).send({ error: 'MAX_CONCURRENT limit reached', maxConcurrent })
  }

  const leaseId = uuidv4()
  let displayNumber: number
  try {
    displayNumber = await claimDisplayNumber(maxConcurrent, leaseId, ADMIN_LEASE_EXPIRES_AT, true)
  } catch (err) {
    if ((err as Error).message === 'No display numbers available') {
      return reply.code(503).send({ error: 'No display numbers available' })
    }
    throw err
  }

  const result = await spawnDisplayProcesses(fastify, displayNumber)
  if ('error' in result) {
    await db.query('DELETE FROM displays WHERE display_number = $1', [displayNumber])
    return reply.code(500).send({ error: 'Failed to spawn Xvfb', details: result.error })
  }
  const { pid, vncPid, pulsePid } = result
  const vncPort = 5900 + displayNumber

  await db.query(
    'UPDATE displays SET pid = $1, vnc_pid = $2, pulse_pid = $3 WHERE display_number = $4',
    [pid, vncPid, pulsePid, displayNumber]
  )

  fastify.log.info(`[admin] :${displayNumber} PID=${pid} vncPID=${vncPid} vncPort=${vncPort} lease=${leaseId} no_expiry=true`)
  notifyChange()

  return reply.code(200).send({
    display: `:${displayNumber}`,
    leaseId,
    expiresAt: ADMIN_LEASE_EXPIRES_AT.toISOString(),
    vncPort,
    noExpiry: true,
  })
}

async function handleAdminDelete(fastify: FastifyInstance, id: string, reply: FastifyReply) {
  const db = getPool()
  const { rows } = await db.query('SELECT * FROM displays WHERE id = $1', [parseInt(id)])
  if (rows.length === 0) return reply.code(404).send({ error: 'Display not found' })

  const display = rows[0]
  await killXvfb(display.pid, display.display_number, display.vnc_pid)

  await db.query(
    `INSERT INTO displays_archive
       (display_number, pid, lease_id, checked_out_at, expires_at, reason)
     VALUES ($1, $2, $3, $4, $5, 'released')`,
    [display.display_number, display.pid, display.lease_id, display.checked_out_at, display.expires_at]
  )
  await db.query('DELETE FROM displays WHERE id = $1', [display.id])

  fastify.log.info(`[admin] force-released :${display.display_number} PID=${display.pid}`)
  notifyChange()
  return reply.code(200).send({ ok: true })
}

export default async function adminRoute(fastify: FastifyInstance) {
  fastify.post('/api/admin/checkout', { preHandler: authenticate }, (_request, reply) =>
    handleAdminCheckout(fastify, reply))

  fastify.delete<{ Params: { id: string } }>(
    '/api/admin/display/:id',
    { preHandler: authenticate },
    (request, reply) => handleAdminDelete(fastify, request.params.id, reply),
  )

  fastify.post('/api/admin/trigger-sweep', { preHandler: authenticate }, async (_request, reply) => {
    const swept = await runSweep()
    return reply.code(200).send({ ok: true, swept })
  })
}
