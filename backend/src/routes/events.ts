import type { FastifyInstance } from 'fastify'
import { poolEvents } from '../events.js'
import { authenticate } from '../middleware/authenticate.js'

export default async function eventsRoute(fastify: FastifyInstance) {
  fastify.get('/api/events', { preHandler: authenticate }, async (request, reply) => {
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    reply.raw.write('data: connected\n\n')

    const send = () => reply.raw.write('data: change\n\n')
    poolEvents.on('change', send)

    // Keepalive ping every 15s so proxies don't close the connection
    const ping = setInterval(() => reply.raw.write(':ping\n\n'), 15_000)

    request.raw.on('close', () => {
      poolEvents.off('change', send)
      clearInterval(ping)
    })

    // Keep the connection open — never resolve this promise
    await new Promise(() => {})
  })
}
