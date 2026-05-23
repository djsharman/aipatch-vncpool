import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import { post, get, resetDb, closeTestPool, getTestPool } from './helpers.js'

beforeEach(async () => {
  await resetDb()
})

afterAll(async () => {
  await closeTestPool()
})

describe('sweeper', () => {
  it('archives and kills expired displays', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }

    // Force the lease to be expired in the DB
    const db = getTestPool()
    await db.query(
      "UPDATE displays SET expires_at = NOW() - interval '1 second' WHERE lease_id = $1",
      [co.leaseId]
    )

    // Trigger sweep via admin endpoint
    const { body: sweepResult } = await post('/api/admin/trigger-sweep') as { status: number; body: Record<string, unknown> }
    expect(sweepResult.swept).toBeGreaterThanOrEqual(1)

    // Validate returns 410 — display is gone from the active pool
    const { status } = await get(`/api/validate/${co.leaseId}`) as { status: number; body: unknown }
    expect(status).toBe(410)

    // Row should be in archive with reason 'expired'
    const { rows } = await db.query(
      'SELECT * FROM displays_archive WHERE lease_id = $1',
      [co.leaseId]
    )
    expect(rows.length).toBe(1)
    expect(rows[0].reason).toBe('expired')
  })
})
