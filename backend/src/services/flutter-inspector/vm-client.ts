import WebSocket from 'ws'

interface RpcResponse {
  id: number
  result?: unknown
  error?: { code: number; message: string; data?: unknown }
}

export class VmServiceClient {
  private ws: WebSocket
  private cmdId = 1
  private pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>()
  private ready: Promise<void>

  constructor(uri: string) {
    this.ws = new WebSocket(uri)

    this.ready = new Promise((resolve, reject) => {
      this.ws.on('open', resolve)
      this.ws.on('error', reject)
    })

    this.ws.on('message', (data: Buffer | string) => {
      try {
        const msg = JSON.parse(String(data)) as RpcResponse
        if (msg.id !== undefined && this.pending.has(msg.id)) {
          const p = this.pending.get(msg.id)!
          this.pending.delete(msg.id)
          if (msg.error) p.reject(new Error(`RPC error ${msg.error.code}: ${msg.error.message}`))
          else p.resolve(msg.result)
        }
      } catch { /* ignore malformed messages */ }
    })
  }

  async waitReady(): Promise<void> { await this.ready }

  async call(method: string, params?: Record<string, unknown>): Promise<unknown> {
    const id = this.cmdId++
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.ws.send(JSON.stringify({ jsonrpc: '2.0', method, params: params ?? {}, id }))
    })
  }

  close(): void { this.ws.close() }
}

const connectionCache = new Map<string, { client: VmServiceClient; isolateId: string; lastUsed: number }>()

setInterval(() => {
  const now = Date.now()
  for (const [key, entry] of connectionCache) {
    if (now - entry.lastUsed > 5 * 60 * 1000) {
      entry.client.close()
      connectionCache.delete(key)
    }
  }
}, 5 * 60 * 1000).unref()

export async function getClient(vmServiceUri: string): Promise<{ client: VmServiceClient; isolateId: string }> {
  const cached = connectionCache.get(vmServiceUri)
  if (cached) {
    try {
      await Promise.race([
        cached.client.call('getVM'),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error('ping timeout')), 3000)),
      ])
      cached.lastUsed = Date.now()
      return { client: cached.client, isolateId: cached.isolateId }
    } catch {
      cached.client.close()
      connectionCache.delete(vmServiceUri)
    }
  }

  const client = new VmServiceClient(vmServiceUri)
  await client.waitReady()

  const vm = await client.call('getVM') as { isolates: Array<{ id: string; name: string }> }
  if (!vm.isolates || vm.isolates.length === 0) {
    client.close()
    throw new Error('No isolates found in VM')
  }
  const isolateId = vm.isolates[0].id

  connectionCache.set(vmServiceUri, { client, isolateId, lastUsed: Date.now() })
  return { client, isolateId }
}

export function closeConnection(vmServiceUri: string): void {
  const cached = connectionCache.get(vmServiceUri)
  if (cached) {
    cached.client.close()
    connectionCache.delete(vmServiceUri)
  }
}
