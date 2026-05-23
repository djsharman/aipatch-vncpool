import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import { post, get, resetDb, closeTestPool } from './helpers.js'

// These tests require vncPool service running on :7200 and vncpool-db on :5436

beforeEach(async () => { await resetDb() })
afterAll(async () => { await closeTestPool() })

describe('checkout', () => {
  it('returns a display, leaseId, and expiresAt', async () => {
    const { status, body } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    expect(status).toBe(200)
    expect(body.display).toMatch(/^:\d+$/)
    expect(body.leaseId).toMatch(/^[0-9a-f-]{36}$/)
    expect(new Date(body.expiresAt as string).getTime()).toBeGreaterThan(Date.now())
  })

  it('spawns a real Xvfb process', async () => {
    const { body } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const statusRes = await get('/api/status') as { status: number; body: Record<string, unknown> }
    const displays = (statusRes.body as { displays: Array<{ pid: number; leaseId: string }> }).displays
    const match = displays.find((d) => d.leaseId === body.leaseId)
    expect(match).toBeDefined()
    expect(match!.pid).toBeGreaterThan(0)
    const { body: val } = await get(`/api/validate/${body.leaseId}`) as { status: number; body: Record<string, unknown> }
    expect(val.socketAlive).toBe(true)
    await post('/api/release', { leaseId: body.leaseId })
  })

  it('issues unique display numbers for concurrent checkouts', async () => {
    const results = await Promise.all([
      post('/api/checkout'), post('/api/checkout'), post('/api/checkout'),
    ]) as Array<{ status: number; body: Record<string, unknown> }>

    const displays = results.map((r) => r.body.display)
    const unique = new Set(displays)
    expect(unique.size).toBe(3)

    for (const r of results) await post('/api/release', { leaseId: r.body.leaseId })
  })
})

describe('validate', () => {
  it('returns valid=true for an active lease', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const { status, body } = await get(`/api/validate/${co.leaseId}`) as { status: number; body: Record<string, unknown> }
    expect(status).toBe(200)
    expect(body.valid).toBe(true)
    expect(body.display).toBe(co.display)
    await post('/api/release', { leaseId: co.leaseId })
  })

  it('returns 410 for an unknown leaseId', async () => {
    const { status, body } = await get('/api/validate/00000000-0000-0000-0000-000000000000') as { status: number; body: Record<string, unknown> }
    expect(status).toBe(410)
    expect(body.valid).toBe(false)
  })

  it('returns 410 after release', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    await post('/api/release', { leaseId: co.leaseId })
    const { status, body } = await get(`/api/validate/${co.leaseId}`) as { status: number; body: Record<string, unknown> }
    expect(status).toBe(410)
    expect(body.valid).toBe(false)
    expect(body.reason).toBe('released')
  })
})

describe('release', () => {
  it('kills the Xvfb process', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    await post('/api/release', { leaseId: co.leaseId })
    const { status } = await get(`/api/validate/${co.leaseId}`) as { status: number; body: unknown }
    expect(status).toBe(410)
  })

  it('returns 410 on double-release', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    await post('/api/release', { leaseId: co.leaseId })
    const { status } = await post('/api/release', { leaseId: co.leaseId })
    expect(status).toBe(410)
  })

  it('returns 404 for unknown leaseId', async () => {
    const { status } = await post('/api/release', { leaseId: '00000000-0000-0000-0000-000000000000' })
    expect(status).toBe(404)
  })
})

describe('renew', () => {
  it('extends the expiry', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const originalExpiry = new Date(co.expiresAt as string).getTime()
    await new Promise((r) => setTimeout(r, 100))
    const { status, body } = await post('/api/renew', { leaseId: co.leaseId }) as { status: number; body: Record<string, unknown> }
    expect(status).toBe(200)
    expect(new Date(body.expiresAt as string).getTime()).toBeGreaterThan(originalExpiry)
    await post('/api/release', { leaseId: co.leaseId })
  })

  it('returns 410 on expired/released lease', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    await post('/api/release', { leaseId: co.leaseId })
    const { status } = await post('/api/renew', { leaseId: co.leaseId })
    expect(status).toBe(410)
  })
})
