import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify'
import { spawn, type ChildProcess } from 'child_process'
import { getPool } from '../db/client.js'

// Active audio capture processes keyed by leaseId
const captures = new Map<string, ChildProcess>()

const leaseIdBodySchema = {
  body: {
    type: 'object',
    required: ['leaseId'],
    properties: { leaseId: { type: 'string' } },
  },
}

async function getLeaseRow(leaseId: string) {
  const db = getPool()
  const { rows } = await db.query(
    'SELECT display_number, pulse_pid FROM displays WHERE lease_id = $1',
    [leaseId],
  )
  return rows[0]
}

function buildStreamUrl(request: FastifyRequest, leaseId: string): string {
  const port = parseInt(process.env.PORT ?? '7201')
  const host = process.env.AUDIO_HOST ?? request.hostname.split(':')[0]
  const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http'
  return `${protocol}://${host}:${port}/api/audio/${leaseId}`
}

async function handleAudioStart(
  fastify: FastifyInstance,
  request: FastifyRequest<{ Body: { leaseId: string } }>,
  reply: FastifyReply,
) {
  const { leaseId } = request.body
  const row = await getLeaseRow(leaseId)
  if (!row) return reply.code(404).send({ error: 'Lease not found' })
  if (!row.pulse_pid) return reply.code(400).send({ error: 'No PulseAudio running on this display' })

  stopCapture(leaseId)
  const streamUrl = buildStreamUrl(request, leaseId)
  fastify.log.info(`[audio] capture started for :${row.display_number} lease=${leaseId}`)
  return reply.code(200).send({ streamUrl })
}

function spawnParec(displayNumber: number): ChildProcess {
  const runtimeDir = `/tmp/pulse-${displayNumber}`
  return spawn('parec', [
    '--server', `unix:${runtimeDir}/native`,
    '--monitor-stream=0',
    '--format=s16le',
    '--rate=48000',
    '--channels=2',
  ], {
    stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...process.env, PULSE_RUNTIME_PATH: runtimeDir, XDG_RUNTIME_DIR: runtimeDir },
  })
}

async function handleAudioStream(
  fastify: FastifyInstance,
  request: FastifyRequest<{ Params: { leaseId: string } }>,
  reply: FastifyReply,
) {
  const { leaseId } = request.params
  const row = await getLeaseRow(leaseId)
  if (!row) return reply.code(404).send({ error: 'Lease not found' })

  const parec = spawnParec(row.display_number)
  captures.set(leaseId, parec)

  reply.raw.writeHead(200, {
    'Content-Type': 'audio/pcm',
    'Transfer-Encoding': 'chunked',
    'X-Audio-Format': 's16le',
    'X-Audio-Rate': '48000',
    'X-Audio-Channels': '2',
  })

  parec.stdout!.pipe(reply.raw)

  request.raw.on('close', () => {
    parec.kill('SIGTERM')
    captures.delete(leaseId)
    fastify.log.info(`[audio] stream closed for lease=${leaseId}`)
  })

  parec.on('exit', () => {
    captures.delete(leaseId)
    if (!reply.raw.writableEnded) reply.raw.end()
  })
}

export default async function audioRoute(fastify: FastifyInstance) {
  fastify.post<{ Body: { leaseId: string } }>('/api/audio/start', { schema: leaseIdBodySchema },
    (request, reply) => handleAudioStart(fastify, request, reply))

  fastify.get<{ Params: { leaseId: string } }>('/api/audio/:leaseId',
    (request, reply) => handleAudioStream(fastify, request, reply))

  fastify.post<{ Body: { leaseId: string } }>('/api/audio/stop', { schema: leaseIdBodySchema },
    async (request, reply) => {
      const { leaseId } = request.body
      stopCapture(leaseId)
      fastify.log.info(`[audio] capture stopped for lease=${leaseId}`)
      return reply.code(200).send({ ok: true })
    })
}

function stopCapture(leaseId: string): void {
  const proc = captures.get(leaseId)
  if (proc) {
    proc.kill('SIGTERM')
    captures.delete(leaseId)
  }
}

/** Clean up audio capture when a display is released */
export function cleanupAudio(leaseId: string): void {
  stopCapture(leaseId)
}
