import { describe, it, expect, beforeEach, afterAll } from 'vitest'
import { post, resetDb, closeTestPool } from './helpers.js'

// These tests require:
// - vncPool service running
// - /vncPoolApps/ mounted in the container
// - /vncPoolApps/test-app/run.sh to exist and be executable (created by make test-setup-app)

beforeEach(async () => {
  await resetDb()
})

afterAll(async () => {
  await closeTestPool()
})

describe('launch-app', () => {
  it('rejects binaries outside /vncPoolApps/', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    const { status } = await post('/api/interact/launch-app', {
      leaseId,
      binary: '/usr/bin/xterm',
    })
    expect(status).toBe(403)

    await post('/api/release', { leaseId })
  })

  it('rejects path traversal attempts', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    const { status } = await post('/api/interact/launch-app', {
      leaseId,
      binary: '/vncPoolApps/../../etc/passwd',
    })
    expect(status).toBe(403)

    await post('/api/release', { leaseId })
  })

  it('rejects nonexistent binaries', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    const { status } = await post('/api/interact/launch-app', {
      leaseId,
      binary: '/vncPoolApps/does-not-exist/run',
    })
    expect(status).toBe(403)

    await post('/api/release', { leaseId })
  })

  it('launches a valid app and returns pid', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    const { status, body } = await post('/api/interact/launch-app', {
      leaseId,
      binary: '/vncPoolApps/test-app/run.sh',
    }) as { status: number; body: Record<string, unknown> }

    expect(status).toBe(200)
    expect(body.ok).toBe(true)
    expect(body.pid).toBeGreaterThan(0)
    expect(body.binary).toBe('/vncPoolApps/test-app/run.sh')

    await post('/api/release', { leaseId })
  })

  it('passes args and env to the launched app', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    const { status, body } = await post('/api/interact/launch-app', {
      leaseId,
      binary: '/vncPoolApps/test-app/run.sh',
      args: ['--test-flag'],
      env: { TEST_VAR: 'hello' },
    }) as { status: number; body: Record<string, unknown> }

    expect(status).toBe(200)
    expect(body.ok).toBe(true)

    await post('/api/release', { leaseId })
  })
})

describe('kill-app', () => {
  it('returns 404 when no app is running', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    const { status } = await post('/api/interact/kill-app', { leaseId })
    expect(status).toBe(404)

    await post('/api/release', { leaseId })
  })

  it('kills a running app', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    await post('/api/interact/launch-app', {
      leaseId,
      binary: '/vncPoolApps/test-app/run.sh',
    })

    const { status, body } = await post('/api/interact/kill-app', { leaseId }) as { status: number; body: Record<string, unknown> }
    expect(status).toBe(200)
    expect(body.ok).toBe(true)

    // Second kill should return 404
    const { status: status2 } = await post('/api/interact/kill-app', { leaseId })
    expect(status2).toBe(404)

    await post('/api/release', { leaseId })
  })

  it('app is cleaned up on lease release', async () => {
    const { body: co } = await post('/api/checkout') as { status: number; body: Record<string, unknown> }
    const leaseId = co.leaseId as string

    const { body: launchBody } = await post('/api/interact/launch-app', {
      leaseId,
      binary: '/vncPoolApps/test-app/run.sh',
    }) as { status: number; body: Record<string, unknown> }
    const pid = launchBody.pid as number
    expect(pid).toBeGreaterThan(0)

    // Release the lease — should also kill the app
    await post('/api/release', { leaseId })

    // The process should be dead (give it a moment to clean up)
    await new Promise(r => setTimeout(r, 500))
    let alive = true
    try { process.kill(pid, 0) } catch { alive = false }
    expect(alive).toBe(false)
  })
})
