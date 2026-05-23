import type { FastifyReply } from 'fastify'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { getDisplay, screenshotPath } from './util.js'

const execFileAsync = promisify(execFile)

export interface ScreenshotBody { leaseId: string; filename?: string }

export async function handleScreenshot(body: ScreenshotBody, reply: FastifyReply) {
  const { leaseId, filename } = body
  const displayNumber = await getDisplay(leaseId)
  if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })
  const path = screenshotPath(filename)
  try {
    await execFileAsync('import', ['-window', 'root', path], { env: { ...process.env, DISPLAY: `:${displayNumber}` } })
    return reply.code(200).send({ ok: true, path })
  } catch (err) {
    return reply.code(500).send({ error: 'screenshot failed', details: String(err) })
  }
}

export interface ScreenshotRegionBody { leaseId: string; x: number; y: number; width: number; height: number; scale?: number; filename?: string }

export async function handleScreenshotRegion(body: ScreenshotRegionBody, reply: FastifyReply) {
  const { leaseId, x, y, width, height, scale = 1, filename } = body
  const displayNumber = await getDisplay(leaseId)
  if (displayNumber === null) return reply.code(410).send({ error: 'Lease not found or expired' })
  if (x < 0 || y < 0 || width <= 0 || height <= 0) {
    return reply.code(400).send({ error: 'x, y must be >= 0; width, height must be > 0' })
  }
  if (scale < 1 || scale > 4) return reply.code(400).send({ error: 'scale must be between 1 and 4' })

  const path = screenshotPath(filename)
  const args = ['-window', 'root', '-crop', `${width}x${height}+${x}+${y}`]
  if (scale > 1) args.push('-resize', `${scale * 100}%`)
  args.push(path)

  try {
    await execFileAsync('import', args, { env: { ...process.env, DISPLAY: `:${displayNumber}` } })
    return reply.code(200).send({
      ok: true, path, region: { x, y, width, height },
      outputSize: { width: Math.round(width * scale), height: Math.round(height * scale) }, scale,
    })
  } catch (err) {
    return reply.code(500).send({ error: 'screenshot-region failed', details: String(err) })
  }
}
