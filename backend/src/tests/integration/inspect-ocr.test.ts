import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import { post, resetDb, closeTestPool } from './helpers.js'

beforeEach(async () => { await resetDb() })
afterAll(async () => { await closeTestPool() })

describe('POST /api/interact/ocr-locate', () => {
  it('returns 410 for invalid lease', async () => {
    const { status } = await post('/api/interact/ocr-locate', {
      leaseId: 'not-a-uuid', query: 'test',
    })
    expect(status).toBe(410)
  })

  it('returns 410 for non-existent lease', async () => {
    const { status } = await post('/api/interact/ocr-locate', {
      leaseId: '00000000-0000-0000-0000-000000000000', query: 'test',
    })
    expect(status).toBe(410)
  })

  it('returns 400 when query missing in exact mode', async () => {
    const { body: co } = await post('/api/checkout')
    const leaseId = (co as { leaseId: string }).leaseId
    try {
      const { status, body } = await post('/api/interact/ocr-locate', { leaseId, matchMode: 'exact' })
      expect(status).toBe(400)
      expect((body as { error: string }).error).toMatch(/query/i)
    } finally {
      await post('/api/release', { leaseId })
    }
  })

  it('returns matches array for valid lease with "all" mode', async () => {
    const { body: co } = await post('/api/checkout')
    const leaseId = (co as { leaseId: string }).leaseId
    try {
      await new Promise(r => setTimeout(r, 1000))
      const { status, body } = await post('/api/interact/ocr-locate', { leaseId, matchMode: 'all' })
      expect(status).toBe(200)
      const result = body as { ok: boolean; matches: unknown[] }
      expect(result.ok).toBe(true)
      expect(Array.isArray(result.matches)).toBe(true)
    } finally {
      await post('/api/release', { leaseId })
    }
  })

  it('returns match with center coordinates when text is found', async () => {
    const { body: co } = await post('/api/checkout')
    const leaseId = (co as { leaseId: string }).leaseId
    try {
      await new Promise(r => setTimeout(r, 1000))
      const { status, body } = await post('/api/interact/ocr-locate', { leaseId, matchMode: 'all' })
      expect(status).toBe(200)
      const result = body as { ok: boolean; matches: Array<{ text: string; x: number; y: number; width: number; height: number; center: { x: number; y: number }; confidence: number }> }
      if (result.matches.length > 0) {
        const m = result.matches[0]
        expect(typeof m.text).toBe('string')
        expect(typeof m.x).toBe('number')
        expect(typeof m.y).toBe('number')
        expect(typeof m.width).toBe('number')
        expect(typeof m.height).toBe('number')
        expect(typeof m.center.x).toBe('number')
        expect(typeof m.center.y).toBe('number')
        expect(typeof m.confidence).toBe('number')
      }
    } finally {
      await post('/api/release', { leaseId })
    }
  })
})
