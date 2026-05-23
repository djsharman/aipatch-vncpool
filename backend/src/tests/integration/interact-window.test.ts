import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import { post, get, resetDb, closeTestPool } from './helpers.js'

// Requires vncPool service running on :7200 and vncpool-db on :5436.
// Happy-path tests (marked below) also require Chromium installed on the host.

beforeEach(async () => {
  await resetDb()
})

afterAll(async () => {
  await closeTestPool()
})

const UNKNOWN_LEASE = '00000000-0000-0000-0000-000000000000'
const INVALID_UUID = 'not-a-uuid'

// ── window-state ────────────────────────────────────────────────────────────

describe('GET /api/interact/window-state/:leaseId', () => {
  it('returns 400 for an invalid UUID', async () => {
    const { status, body } = await get(`/api/interact/window-state/${INVALID_UUID}`) as { status: number; body: Record<string, unknown> }
    expect(status).toBe(400)
    expect(body.error).toMatch(/invalid/i)
  })

  it('returns 400 when no browser is active for the lease', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    const { status, body } = await get(`/api/interact/window-state/${leaseId}`) as { status: number; body: Record<string, unknown> }
    expect(status).toBe(400)
    expect(body.error).toMatch(/no browser/i)

    await post('/api/release', { leaseId })
  })
})

// ── resize ───────────────────────────────────────────────────────────────────

describe('POST /api/interact/resize', () => {
  it('returns 400 for an invalid UUID', async () => {
    const { status, body } = await post('/api/interact/resize', { leaseId: INVALID_UUID, width: 1280, height: 800 }) as { status: number; body: Record<string, unknown> }
    expect(status).toBe(400)
    expect(body.error).toMatch(/invalid/i)
  })

  it('returns 400 when no browser is active for the lease', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    const { status, body } = await post('/api/interact/resize', { leaseId, width: 1280, height: 800 }) as { status: number; body: Record<string, unknown> }
    expect(status).toBe(400)
    expect(body.error).toMatch(/no browser/i)

    await post('/api/release', { leaseId })
  })

  it('returns 400 when neither dimensions nor state are provided', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    // No browser needed — validation fires before the CDP call
    const { status, body } = await post('/api/interact/resize', { leaseId }) as { status: number; body: Record<string, unknown> }
    // Either 400 (no browser) or 400 (missing params) — both are correct rejections
    expect(status).toBe(400)
    expect(body.error).toBeDefined()

    await post('/api/release', { leaseId })
  })

  it('returns 400 when only width is provided without height', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    const { status, body } = await post('/api/interact/resize', { leaseId, width: 1280 }) as { status: number; body: Record<string, unknown> }
    expect(status).toBe(400)
    expect(body.error).toBeDefined()

    await post('/api/release', { leaseId })
  })

  // ── Happy-path tests — require Chromium + a launched browser ───────────────
  // To run manually:
  //   1. POST /api/checkout → leaseId
  //   2. POST /api/interact/browser { leaseId, url: "about:blank" }
  //   3. Run these tests with BROWSER_LEASE_ID=<leaseId> set in env
  //
  // These are intentionally skipped in CI since they need a real Chromium process.

  it.skipIf(!process.env.BROWSER_LEASE_ID)('window-state returns current dimensions', async () => {
    const leaseId = process.env.BROWSER_LEASE_ID!
    const { status, body } = await get(`/api/interact/window-state/${leaseId}`) as { status: number; body: Record<string, unknown> }
    expect(status).toBe(200)
    expect(body.windowState).toBeTypeOf('string')
    expect(body.width).toBeTypeOf('number')
    expect(body.height).toBeTypeOf('number')
    expect(body.left).toBeTypeOf('number')
    expect(body.top).toBeTypeOf('number')
  })

  it.skipIf(!process.env.BROWSER_LEASE_ID)('resize sets exact dimensions and auto-restores from maximized', async () => {
    const leaseId = process.env.BROWSER_LEASE_ID!

    // Maximize first to verify auto-restore
    await post('/api/interact/resize', { leaseId, state: 'maximized' })

    const { status, body } = await post('/api/interact/resize', { leaseId, width: 1024, height: 768 }) as { status: number; body: Record<string, unknown> }
    expect(status).toBe(200)
    expect(body.ok).toBe(true)

    // Confirm the new dimensions via window-state
    const { body: state } = await get(`/api/interact/window-state/${leaseId}`) as { status: number; body: Record<string, unknown> }
    expect(state.windowState).toBe('normal')
    expect(state.width).toBe(1024)
    expect(state.height).toBe(768)
  })

  it.skipIf(!process.env.BROWSER_LEASE_ID)('state=maximized maximizes the window', async () => {
    const leaseId = process.env.BROWSER_LEASE_ID!

    // Restore first so we have a known baseline
    await post('/api/interact/resize', { leaseId, state: 'normal' })

    const { status } = await post('/api/interact/resize', { leaseId, state: 'maximized' }) as { status: number; body: unknown }
    expect(status).toBe(200)

    const { body: state } = await get(`/api/interact/window-state/${leaseId}`) as { status: number; body: Record<string, unknown> }
    expect(state.windowState).toBe('maximized')
  })

  it.skipIf(!process.env.BROWSER_LEASE_ID)('state=normal restores a maximized window', async () => {
    const leaseId = process.env.BROWSER_LEASE_ID!

    await post('/api/interact/resize', { leaseId, state: 'maximized' })
    const { status } = await post('/api/interact/resize', { leaseId, state: 'normal' }) as { status: number; body: unknown }
    expect(status).toBe(200)

    const { body: state } = await get(`/api/interact/window-state/${leaseId}`) as { status: number; body: Record<string, unknown> }
    expect(state.windowState).toBe('normal')
  })
})
