import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { authenticate } from '../../middleware/authenticate.js'

type MockReply = {
  code: ReturnType<typeof vi.fn>
  send: ReturnType<typeof vi.fn>
}

function makeReply(): MockReply {
  const reply: MockReply = {
    code: vi.fn(() => reply),
    send: vi.fn(() => reply),
  }
  return reply
}

function makeRequest(headers: Record<string, string> = {}, query: Record<string, string> = {}) {
  return { headers, query } as Parameters<typeof authenticate>[0]
}

describe('authenticate preHandler', () => {
  const original = process.env.VNCPOOL_AUTH_TOKEN

  afterEach(() => {
    if (original === undefined) delete process.env.VNCPOOL_AUTH_TOKEN
    else process.env.VNCPOOL_AUTH_TOKEN = original
  })

  it('passes through when VNCPOOL_AUTH_TOKEN is unset', async () => {
    delete process.env.VNCPOOL_AUTH_TOKEN
    const reply = makeReply()
    await authenticate(makeRequest(), reply as never)
    expect(reply.code).not.toHaveBeenCalled()
    expect(reply.send).not.toHaveBeenCalled()
  })

  describe('when VNCPOOL_AUTH_TOKEN is set', () => {
    beforeEach(() => {
      process.env.VNCPOOL_AUTH_TOKEN = 'expected-secret'
    })

    it('rejects requests without any token', async () => {
      const reply = makeReply()
      await authenticate(makeRequest(), reply as never)
      expect(reply.code).toHaveBeenCalledWith(401)
      expect(reply.send).toHaveBeenCalledWith({ error: 'Unauthorized' })
    })

    it('rejects requests with a wrong bearer token', async () => {
      const reply = makeReply()
      await authenticate(makeRequest({ authorization: 'Bearer nope' }), reply as never)
      expect(reply.code).toHaveBeenCalledWith(401)
    })

    it('rejects requests with a wrong-length token', async () => {
      const reply = makeReply()
      await authenticate(makeRequest({ authorization: 'Bearer x' }), reply as never)
      expect(reply.code).toHaveBeenCalledWith(401)
    })

    it('accepts the correct bearer token', async () => {
      const reply = makeReply()
      await authenticate(makeRequest({ authorization: 'Bearer expected-secret' }), reply as never)
      expect(reply.code).not.toHaveBeenCalled()
    })

    it('accepts the correct token via ?token= query param', async () => {
      const reply = makeReply()
      await authenticate(makeRequest({}, { token: 'expected-secret' }), reply as never)
      expect(reply.code).not.toHaveBeenCalled()
    })

    it('rejects malformed authorization header (no Bearer prefix)', async () => {
      const reply = makeReply()
      await authenticate(makeRequest({ authorization: 'expected-secret' }), reply as never)
      expect(reply.code).toHaveBeenCalledWith(401)
    })
  })
})
