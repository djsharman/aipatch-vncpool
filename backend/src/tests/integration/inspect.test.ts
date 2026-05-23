import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import { post, resetDb, closeTestPool } from './helpers.js'

beforeEach(async () => { await resetDb() })
afterAll(async () => { await closeTestPool() })

describe('POST /api/interact/screenshot-region', () => {
  it('returns 410 for invalid lease', async () => {
    const { status } = await post('/api/interact/screenshot-region', {
      leaseId: 'not-a-uuid', x: 0, y: 0, width: 100, height: 100,
    })
    expect(status).toBe(410)
  })

  it('returns 410 for non-existent lease', async () => {
    const { status } = await post('/api/interact/screenshot-region', {
      leaseId: '00000000-0000-0000-0000-000000000000', x: 0, y: 0, width: 100, height: 100,
    })
    expect(status).toBe(410)
  })

  it('returns 400 for negative coordinates', async () => {
    const { body: co } = await post('/api/checkout')
    const leaseId = (co as { leaseId: string }).leaseId
    try {
      const { status, body } = await post('/api/interact/screenshot-region', {
        leaseId, x: -10, y: 0, width: 100, height: 100,
      })
      expect(status).toBe(400)
      expect((body as { error: string }).error).toMatch(/x, y/)
    } finally {
      await post('/api/release', { leaseId })
    }
  })

  it('returns 400 for zero dimensions', async () => {
    const { body: co } = await post('/api/checkout')
    const leaseId = (co as { leaseId: string }).leaseId
    try {
      const { status } = await post('/api/interact/screenshot-region', {
        leaseId, x: 0, y: 0, width: 0, height: 100,
      })
      expect(status).toBe(400)
    } finally {
      await post('/api/release', { leaseId })
    }
  })

  it('returns 400 for scale outside 1-4 range', async () => {
    const { body: co } = await post('/api/checkout')
    const leaseId = (co as { leaseId: string }).leaseId
    try {
      const { status } = await post('/api/interact/screenshot-region', {
        leaseId, x: 0, y: 0, width: 100, height: 100, scale: 5,
      })
      expect(status).toBe(400)
      expect(((await post('/api/interact/screenshot-region', {
        leaseId, x: 0, y: 0, width: 100, height: 100, scale: 0,
      })).status)).toBe(400)
    } finally {
      await post('/api/release', { leaseId })
    }
  })

  it('returns 200 with correct response shape for valid region', async () => {
    const { body: co } = await post('/api/checkout')
    const leaseId = (co as { leaseId: string }).leaseId
    try {
      await new Promise(r => setTimeout(r, 1000))
      const { status, body } = await post('/api/interact/screenshot-region', {
        leaseId, x: 100, y: 100, width: 200, height: 150,
      })
      expect(status).toBe(200)
      const result = body as { ok: boolean; path: string; region: { x: number; y: number; width: number; height: number }; outputSize: { width: number; height: number }; scale: number }
      expect(result.ok).toBe(true)
      expect(result.path).toMatch(/\.png$/)
      expect(result.region).toEqual({ x: 100, y: 100, width: 200, height: 150 })
      expect(result.outputSize).toEqual({ width: 200, height: 150 })
      expect(result.scale).toBe(1)
    } finally {
      await post('/api/release', { leaseId })
    }
  })

  it('returns doubled dimensions with scale=2', async () => {
    const { body: co } = await post('/api/checkout')
    const leaseId = (co as { leaseId: string }).leaseId
    try {
      await new Promise(r => setTimeout(r, 1000))
      const { status, body } = await post('/api/interact/screenshot-region', {
        leaseId, x: 0, y: 0, width: 200, height: 100, scale: 2,
      })
      expect(status).toBe(200)
      const result = body as { outputSize: { width: number; height: number }; scale: number }
      expect(result.outputSize).toEqual({ width: 400, height: 200 })
      expect(result.scale).toBe(2)
    } finally {
      await post('/api/release', { leaseId })
    }
  })

  it('captures full display at (0,0) with full dimensions', async () => {
    const { body: co } = await post('/api/checkout')
    const leaseId = (co as { leaseId: string }).leaseId
    try {
      await new Promise(r => setTimeout(r, 1000))
      const { status, body } = await post('/api/interact/screenshot-region', {
        leaseId, x: 0, y: 0, width: 1920, height: 1080,
      })
      expect(status).toBe(200)
      expect((body as { ok: boolean }).ok).toBe(true)
    } finally {
      await post('/api/release', { leaseId })
    }
  })
})
