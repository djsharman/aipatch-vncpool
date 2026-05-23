import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import { post, get, del, resetDb, closeTestPool } from './helpers.js'

beforeEach(async () => { await resetDb() })
afterAll(async () => { await closeTestPool() })

describe('admin release', () => {
  it('force-releases by DB id without leaseId', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const statusRes = await get('/api/status') as { status: number; body: Record<string, unknown> }
    const displays = (statusRes.body as { displays: Array<{ id: number; leaseId: string }> }).displays
    const dbId = displays.find((d) => d.leaseId === co.leaseId)!.id

    const { status } = await del(`/api/admin/display/${dbId}`)
    expect(status).toBe(200)

    const { body: val } = await get(`/api/validate/${co.leaseId}`) as { status: number; body: Record<string, unknown> }
    expect(val.valid).toBe(false)
  })
})

describe('status', () => {
  it('returns correct active count', async () => {
    const { body: co1 } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const { body: co2 } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const { body } = await get('/api/status') as { status: number; body: Record<string, unknown> }
    expect((body as { active: number }).active).toBe(2)
    await post('/api/release', { leaseId: co1.leaseId })
    await post('/api/release', { leaseId: co2.leaseId })
  })
})
