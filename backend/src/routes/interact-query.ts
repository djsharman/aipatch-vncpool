import type { FastifyInstance } from 'fastify'
import { handleEvalJs, handleQuerySelector } from './interact-query/eval.js'
import { handleWaitForSelector, handleWaitForNavigation } from './interact-query/wait.js'

export default async function interactQueryRoute(fastify: FastifyInstance) {
  fastify.post<{ Body: { leaseId: string; expression: string; awaitPromise?: boolean; pid?: number } }>(
    '/api/interact/eval-js', (request, reply) => handleEvalJs(request.body, reply))
  fastify.post<{ Body: { leaseId: string; selector: string; attribute?: string; pid?: number } }>(
    '/api/interact/query-selector', (request, reply) => handleQuerySelector(request.body, reply))
  fastify.post<{ Body: { leaseId: string; selector: string; timeoutMs?: number; visible?: boolean; pid?: number } }>(
    '/api/interact/wait-for-selector', (request, reply) => handleWaitForSelector(request.body, reply))
  fastify.post<{ Body: { leaseId: string; timeoutMs?: number; fromUrl?: string; pid?: number } }>(
    '/api/interact/wait-for-navigation', (request, reply) => handleWaitForNavigation(request.body, reply))
}
