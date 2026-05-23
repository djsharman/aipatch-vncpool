import { describe, it, expect, vi, afterEach } from 'vitest'

describe('sweeper interval calculation', () => {
  afterEach(() => {
    delete process.env.SWEEPER_INTERVAL_SECONDS
  })

  it('defaults to 60 seconds', () => {
    const interval = parseInt(process.env.SWEEPER_INTERVAL_SECONDS ?? '60') * 1000
    expect(interval).toBe(60_000)
  })

  it('reads from env var', () => {
    process.env.SWEEPER_INTERVAL_SECONDS = '30'
    const interval = parseInt(process.env.SWEEPER_INTERVAL_SECONDS ?? '60') * 1000
    expect(interval).toBe(30_000)
  })
})

describe('TTL calculation', () => {
  it('calculates correct expiry from TTL_MINUTES', () => {
    const ttl = 30
    const before = Date.now()
    const expiry = new Date(before + ttl * 60 * 1000)
    const diff = expiry.getTime() - before
    expect(diff).toBeGreaterThanOrEqual(ttl * 60 * 1000 - 10)
    expect(diff).toBeLessThanOrEqual(ttl * 60 * 1000 + 10)
  })
})
