import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import { post, resetDb, closeTestPool } from './helpers.js'

// Error-path coverage for the query/eval routes.
// Happy-path coverage lives in tests/e2e/test-browser-query.mjs (needs Chromium).

beforeEach(async () => {
  await resetDb()
})

afterAll(async () => {
  await closeTestPool()
})

const UNKNOWN_LEASE = '00000000-0000-0000-0000-000000000000'
const INVALID_UUID = 'not-a-uuid'

type Res = { status: number; body: Record<string, unknown> }

describe('POST /api/interact/eval-js', () => {
  it('returns 400 for an invalid UUID', async () => {
    const { status, body } = await post('/api/interact/eval-js', { leaseId: INVALID_UUID, expression: '1' }) as Res
    expect(status).toBe(400)
    expect(body.error).toMatch(/invalid/i)
  })

  it('returns 400 when expression is missing', async () => {
    const { status, body } = await post('/api/interact/eval-js', { leaseId: UNKNOWN_LEASE }) as Res
    expect(status).toBe(400)
    expect(body.error).toMatch(/expression/i)
  })

  it('returns 400 when no browser is active for the lease', async () => {
    const { status, body } = await post('/api/interact/eval-js', { leaseId: UNKNOWN_LEASE, expression: '1' }) as Res
    expect(status).toBe(400)
    expect(body.error).toMatch(/no browser/i)
  })
})

describe('POST /api/interact/query-selector', () => {
  it('returns 400 for an invalid UUID', async () => {
    const { status } = await post('/api/interact/query-selector', { leaseId: INVALID_UUID, selector: 'body' }) as Res
    expect(status).toBe(400)
  })

  it('returns 400 when selector is missing', async () => {
    const { status, body } = await post('/api/interact/query-selector', { leaseId: UNKNOWN_LEASE }) as Res
    expect(status).toBe(400)
    expect(body.error).toMatch(/selector/i)
  })

  it('returns 400 when no browser is active', async () => {
    const { status, body } = await post('/api/interact/query-selector', { leaseId: UNKNOWN_LEASE, selector: 'body' }) as Res
    expect(status).toBe(400)
    expect(body.error).toMatch(/no browser/i)
  })
})

describe('POST /api/interact/wait-for-selector', () => {
  it('returns 400 for an invalid UUID', async () => {
    const { status } = await post('/api/interact/wait-for-selector', { leaseId: INVALID_UUID, selector: 'body' }) as Res
    expect(status).toBe(400)
  })

  it('returns 400 when selector is missing', async () => {
    const { status } = await post('/api/interact/wait-for-selector', { leaseId: UNKNOWN_LEASE }) as Res
    expect(status).toBe(400)
  })

  it('returns 400 when no browser is active', async () => {
    const { status, body } = await post('/api/interact/wait-for-selector', { leaseId: UNKNOWN_LEASE, selector: 'body' }) as Res
    expect(status).toBe(400)
    expect(body.error).toMatch(/no browser/i)
  })
})

describe('POST /api/interact/wait-for-navigation', () => {
  it('returns 400 for an invalid UUID', async () => {
    const { status } = await post('/api/interact/wait-for-navigation', { leaseId: INVALID_UUID }) as Res
    expect(status).toBe(400)
  })

  it('returns 400 when no browser is active', async () => {
    const { status, body } = await post('/api/interact/wait-for-navigation', { leaseId: UNKNOWN_LEASE }) as Res
    expect(status).toBe(400)
    expect(body.error).toMatch(/no browser/i)
  })
})
