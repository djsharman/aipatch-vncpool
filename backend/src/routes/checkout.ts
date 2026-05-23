import type { FastifyInstance, FastifyReply } from 'fastify'
import { v4 as uuidv4 } from 'uuid'
import { getPool, claimDisplayNumber } from '../db/client.js'
import { spawnXvfb, spawnX11vnc, spawnWm, spawnPulseAudio, spawnDbusSession } from '../services/xvfb.js'
import { notifyChange } from '../events.js'
import { authenticate } from '../middleware/authenticate.js'

async function checkConcurrentLimit(maxConcurrent: number): Promise<boolean> {
  const db = getPool()
  const { rows } = await db.query<{ count: string }>('SELECT COUNT(*) as count FROM displays')
  return parseInt(rows[0].count) < maxConcurrent
}

async function tryClaim(maxConcurrent: number, leaseId: string, expiresAt: Date) {
  try {
    return { displayNumber: await claimDisplayNumber(maxConcurrent, leaseId, expiresAt) }
  } catch (err) {
    if ((err as Error).message === 'No display numbers available') {
      return { error: 'No display numbers available' }
    }
    throw err
  }
}

async function spawnAuxiliaryProcesses(fastify: FastifyInstance, displayNumber: number) {
  try {
    const dbusAddr = await spawnDbusSession(displayNumber)
    fastify.log.info(`[checkout] :${displayNumber} dbus=${dbusAddr}`)
  } catch (err) {
    fastify.log.warn(`[checkout] dbus-daemon failed for :${displayNumber}: ${err}`)
  }
  spawnWm(displayNumber)

  let vncPid: number | null = null
  try { vncPid = await spawnX11vnc(displayNumber) } catch (err) {
    fastify.log.warn(`[checkout] x11vnc failed to start for :${displayNumber}: ${err}`)
  }
  let pulsePid: number | null = null
  try { pulsePid = await spawnPulseAudio(displayNumber) } catch (err) {
    fastify.log.warn(`[checkout] PulseAudio failed to start for :${displayNumber}: ${err}`)
  }
  return { vncPid, pulsePid }
}

async function performCheckout(fastify: FastifyInstance, reply: FastifyReply) {
  const db = getPool()
  const maxConcurrent = parseInt(process.env.MAX_CONCURRENT ?? '20')
  const ttlMinutes = parseInt(process.env.TTL_MINUTES ?? '30')

  if (!(await checkConcurrentLimit(maxConcurrent))) {
    return reply.code(503).send({ error: 'MAX_CONCURRENT limit reached', maxConcurrent })
  }

  const leaseId = uuidv4()
  const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000)
  const claim = await tryClaim(maxConcurrent, leaseId, expiresAt)
  if ('error' in claim) return reply.code(503).send({ error: claim.error })
  const displayNumber = claim.displayNumber!

  let pid: number
  try {
    pid = await spawnXvfb(displayNumber)
  } catch (err) {
    await db.query('DELETE FROM displays WHERE display_number = $1', [displayNumber])
    return reply.code(500).send({ error: 'Failed to spawn Xvfb', details: String(err) })
  }

  const { vncPid, pulsePid } = await spawnAuxiliaryProcesses(fastify, displayNumber)
  const vncPort = 5900 + displayNumber

  await db.query(
    'UPDATE displays SET pid = $1, vnc_pid = $2, pulse_pid = $3 WHERE display_number = $4',
    [pid, vncPid, pulsePid, displayNumber]
  )

  fastify.log.info(`[checkout] :${displayNumber} PID=${pid} vncPID=${vncPid} vncPort=${vncPort} lease=${leaseId}`)
  notifyChange()

  return reply.code(200).send({
    display: `:${displayNumber}`,
    leaseId,
    expiresAt: expiresAt.toISOString(),
    vncPort,
    warning: 'This display is yours exclusively. Never use any other display number — those belong to other leases.',
  })
}

export default async function checkoutRoute(fastify: FastifyInstance) {
  fastify.post('/api/checkout', { preHandler: authenticate }, (_request, reply) =>
    performCheckout(fastify, reply))
}
