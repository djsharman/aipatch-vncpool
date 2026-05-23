import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import { post, get, resetDb, closeTestPool, getTestPool } from './helpers.js'
import { runRecovery } from '../../services/recovery.js'
import { v4 as uuidv4 } from 'uuid'

beforeEach(async () => {
  await resetDb()
})

afterAll(async () => {
  await closeTestPool()
})

describe('recovery', () => {
  // Skipped: this test requires spawning Xvfb directly in the same process namespace as
  // the service to simulate an orphaned process. That's only possible when running inside
  // the container. The "cleans up dead process" test below covers the recoverable path.
  it.skip('re-adopts a live Xvfb process', async () => {})

  it('cleans up a dead Xvfb process', async () => {
    const db = getTestPool()
    const leaseId = uuidv4()

    // Insert a row with a PID that doesn't exist
    await db.query(
      `INSERT INTO displays (display_number, pid, lease_id, expires_at)
       VALUES ($1, $2, $3, NOW() + interval '30 minutes')`,
      [3002, 999998, leaseId]
    )

    const { adopted, cleaned } = await runRecovery()
    expect(cleaned).toBeGreaterThanOrEqual(1)

    // Row should be in archive
    const { rows } = await db.query(
      'SELECT * FROM displays_archive WHERE lease_id = $1',
      [leaseId]
    )
    expect(rows.length).toBe(1)
    expect(rows[0].reason).toBe('restart_cleanup')
  })
})
