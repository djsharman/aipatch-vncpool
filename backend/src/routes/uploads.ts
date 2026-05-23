import type { FastifyInstance } from 'fastify'
import { authenticate } from '../middleware/authenticate.js'

const UPLOADS_PATH_HOST = process.env.UPLOADS_DIR ?? './vncPoolUploads'
const UPLOADS_PATH_CONTAINER = '/vncPoolUploads'
const RETENTION_DAYS = 7

export default async function uploadsRoute(fastify: FastifyInstance) {
  fastify.get('/api/uploads/info', { preHandler: authenticate }, async (_request, reply) => {
    return reply.code(200).send({
      hostPath: UPLOADS_PATH_HOST,
      containerPath: UPLOADS_PATH_CONTAINER,
      retentionDays: RETENTION_DAYS,
      policy: `Files in this folder are automatically deleted after ${RETENTION_DAYS} days. Please clean up your own files when they are no longer needed.`,
    })
  })
}
