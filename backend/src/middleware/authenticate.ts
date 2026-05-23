import type { FastifyRequest, FastifyReply } from 'fastify'

/**
 * Bearer-token preHandler. When VNCPOOL_AUTH_TOKEN is set, requests must
 * carry a matching `Authorization: Bearer <token>` header or `?token=` query
 * param. Token unset → pass (development / Tailscale-only deployments).
 */
export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  const expected = process.env.VNCPOOL_AUTH_TOKEN
  if (!expected) return

  const header = request.headers.authorization
  const headerToken = header?.startsWith('Bearer ') ? header.slice(7) : undefined
  const queryToken = (request.query as { token?: string } | undefined)?.token
  const presented = headerToken ?? queryToken

  if (!presented || !timingSafeEqual(presented, expected)) {
    return reply.code(401).send({ error: 'Unauthorized' })
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
