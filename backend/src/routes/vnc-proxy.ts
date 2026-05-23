import type { FastifyInstance } from 'fastify'
import net from 'net'
import { getPool } from '../db/client.js'

export default async function vncProxyRoute(fastify: FastifyInstance) {
  fastify.get<{ Params: { port: string } }>('/ws/vnc/:port', { websocket: true }, async (socket, request) => {
    const vncPort = parseInt(request.params.port)

    if (isNaN(vncPort) || vncPort < 5900 || vncPort > 65535) {
      socket.close(1008, 'Invalid port')
      return
    }

    // Verify this port belongs to an active display
    const db = getPool()
    const { rows } = await db.query(
      'SELECT 1 FROM displays WHERE 5900 + display_number = $1',
      [vncPort]
    )
    if (rows.length === 0) {
      socket.close(1008, 'Not an active display')
      return
    }

    // Proxy WebSocket ↔ TCP (x11vnc)
    const tcp = net.connect(vncPort, '127.0.0.1')

    tcp.on('data', (data) => {
      if (socket.readyState === socket.OPEN) {
        socket.send(data)
      }
    })

    tcp.on('close', () => socket.close())
    tcp.on('error', () => socket.close())

    socket.on('message', (data: Buffer) => {
      if (!tcp.destroyed) tcp.write(data)
    })

    socket.on('close', () => tcp.destroy())
    socket.on('error', () => tcp.destroy())
  })
}
