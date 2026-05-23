import type { FastifyInstance } from 'fastify'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { readFileSync, unlinkSync } from 'fs'
import { getPool } from '../db/client.js'

const execFileAsync = promisify(execFile)

// Per-display cache: avoid hammering ImageMagick if multiple clients are watching
const cache = new Map<number, { data: Buffer; at: number }>()
const CACHE_TTL_MS = 5_000

async function captureThumbnail(displayNumber: number): Promise<Buffer> {
  const cached = cache.get(displayNumber)
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.data

  const tmpFile = `/tmp/thumb-${displayNumber}.jpg`
  await execFileAsync(
    'import',
    ['-window', 'root', '-resize', '480x270', '-quality', '70', tmpFile],
    {
      env: { ...process.env, DISPLAY: `:${displayNumber}` },
      timeout: 5_000,
    }
  )
  const data = readFileSync(tmpFile)
  try { unlinkSync(tmpFile) } catch { /* fine */ }
  cache.set(displayNumber, { data, at: Date.now() })
  return data
}

export default async function thumbnailRoute(fastify: FastifyInstance) {
  fastify.get<{ Params: { displayNumber: string } }>(
    '/api/thumbnail/:displayNumber',
    async (request, reply) => {
      const displayNumber = parseInt(request.params.displayNumber)
      if (isNaN(displayNumber)) {
        return reply.code(400).send({ error: 'Invalid display number' })
      }

      const db = getPool()
      const { rows } = await db.query(
        'SELECT 1 FROM displays WHERE display_number = $1',
        [displayNumber]
      )
      if (rows.length === 0) {
        return reply.code(404).send({ error: 'Display not active' })
      }

      try {
        const data = await captureThumbnail(displayNumber)
        return reply
          .header('Content-Type', 'image/jpeg')
          .header('Cache-Control', 'no-store')
          .send(data)
      } catch {
        return reply.code(503).send({ error: 'Capture failed' })
      }
    }
  )
}
