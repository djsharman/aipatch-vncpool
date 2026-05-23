import Fastify from 'fastify'
import cors from '@fastify/cors'
import staticFiles from '@fastify/static'
import websocket from '@fastify/websocket'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'
import { readFileSync, existsSync } from 'fs'
import { runMigrations } from './db/client.js'
import { runRecovery } from './services/recovery.js'
import { startSweeper } from './services/sweeper.js'
import checkoutRoute from './routes/checkout.js'
import releaseRoute from './routes/release.js'
import renewRoute from './routes/renew.js'
import validateRoute from './routes/validate.js'
import statusRoute from './routes/status.js'
import adminRoute from './routes/admin.js'
import vncProxyRoute from './routes/vnc-proxy.js'
import thumbnailRoute from './routes/thumbnail.js'
import uploadsRoute from './routes/uploads.js'
import interactRoute from './routes/interact.js'
import interactQueryRoute from './routes/interact-query.js'
import eventsRoute from './routes/events.js'
import audioRoute from './routes/audio.js'
import inspectRoute from './routes/inspect.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const projectRoot = join(__dirname, '..', '..')

const certPath = process.env.TLS_CERT ?? join(projectRoot, 'server.crt')
const keyPath  = process.env.TLS_KEY  ?? join(projectRoot, 'server.key')
const hasTls = existsSync(certPath) && existsSync(keyPath)

const fastify = Fastify({
  logger: {
    transport: { target: 'pino-pretty' },
  },
  ...(hasTls ? {
    https: {
      cert: readFileSync(certPath),
      key:  readFileSync(keyPath),
    },
  } : {}),
})

await fastify.register(cors, { origin: '*' })
await fastify.register(websocket)

// Serve noVNC static files at /novnc/
await fastify.register(staticFiles, {
  root: '/usr/share/novnc',
  prefix: '/novnc/',
  decorateReply: false,
})

// Serve React frontend
const frontendDist = join(__dirname, '..', '..', 'frontend', 'dist')
await fastify.register(staticFiles, {
  root: frontendDist,
  prefix: '/',
})

// Liveness probe — used by recovery health checks and uptime monitors.
fastify.get('/health', async () => ({ status: 'ok' }))

// API routes
await fastify.register(checkoutRoute)
await fastify.register(releaseRoute)
await fastify.register(renewRoute)
await fastify.register(validateRoute)
await fastify.register(statusRoute)
await fastify.register(adminRoute)
await fastify.register(vncProxyRoute)
await fastify.register(thumbnailRoute)
await fastify.register(uploadsRoute)
await fastify.register(interactRoute)
await fastify.register(interactQueryRoute)
await fastify.register(eventsRoute)
await fastify.register(audioRoute)
await fastify.register(inspectRoute)

// SPA fallback — any non-/api GET serves index.html
fastify.setNotFoundHandler(async (request, reply) => {
  if (!request.url.startsWith('/api') && !request.url.startsWith('/novnc') && !request.url.startsWith('/ws')) {
    return reply.sendFile('index.html')
  }
  return reply.code(404).send({ error: 'Not found' })
})

// Startup
const port = parseInt(process.env.PORT ?? (hasTls ? '7201' : '7200'))
const host = hasTls ? '0.0.0.0' : '127.0.0.1'

await runMigrations()
await runRecovery()
startSweeper()

await fastify.listen({ port, host })
const proto = hasTls ? 'https' : 'http'
console.log(`[vncPool] listening on ${proto}://${host}:${port}`)
if (hasTls) console.log(`[vncPool] TLS enabled with cert: ${certPath}`)
