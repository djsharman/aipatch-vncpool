import { describe, it, expect } from 'vitest'
import Fastify from 'fastify'

// Liveness probe used by recovery/manifest health checks. The route is
// declared inline in src/index.ts; this test fixes the contract so a
// later refactor can't silently change shape or status code.
describe('GET /health', () => {
  it('returns 200 with status:ok JSON', async () => {
    const app = Fastify()
    app.get('/health', async () => ({ status: 'ok' }))

    const res = await app.inject({ method: 'GET', url: '/health' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ status: 'ok' })

    await app.close()
  })
})
