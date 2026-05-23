import WebSocket from 'ws'

export type CdpSend = (method: string, params?: object) => Promise<unknown>
export type CdpOn = (event: string, handler: (params: unknown) => void) => void

export async function getCdpTarget(debugPort: number): Promise<string> {
  const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`)
  const targets = await res.json() as Array<{ webSocketDebuggerUrl?: string; type: string }>
  const page = targets.find(t => t.type === 'page')
  if (!page?.webSocketDebuggerUrl) throw new Error('No page target found in Chrome DevTools')
  return page.webSocketDebuggerUrl
}

export async function waitForCdpReady(debugPort: number, waitForUrl = false, timeoutMs = 10000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  let delay = 50
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`)
      const targets = await res.json() as Array<{ webSocketDebuggerUrl?: string; type: string; url?: string }>
      const page = targets.find(t => t.type === 'page')
      if (!page?.webSocketDebuggerUrl) throw new Error('No page target')
      if (waitForUrl && (!page.url || page.url === 'about:blank')) throw new Error('Still on about:blank')
      return
    } catch {
      await new Promise(r => setTimeout(r, delay))
      delay = Math.min(delay * 2, 500)
    }
  }
  throw new Error(`CDP not ready on port ${debugPort} after ${timeoutMs}ms`)
}

export async function withCdp<T>(
  wsUrl: string,
  fn: (send: CdpSend, on: CdpOn) => Promise<T>,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const ws = new WebSocket(wsUrl)
    let cmdId = 1
    const pending = new Map<number, (result: unknown) => void>()
    const eventHandlers = new Map<string, (params: unknown) => void>()

    ws.on('open', async () => {
      const send: CdpSend = (method, params = {}) => new Promise((res) => {
        const id = cmdId++
        pending.set(id, res)
        ws.send(JSON.stringify({ id, method, params }))
      })
      const on: CdpOn = (event, handler) => { eventHandlers.set(event, handler) }
      try {
        const result = await fn(send, on)
        resolve(result)
      } catch (e) {
        reject(e)
      } finally {
        ws.close()
      }
    })

    ws.on('message', (data: Buffer | string) => {
      try {
        const msg = JSON.parse(String(data)) as {
          id?: number
          method?: string
          result?: unknown
          params?: unknown
        }
        if (msg.id !== undefined && pending.has(msg.id)) {
          pending.get(msg.id)!(msg.result)
          pending.delete(msg.id)
        } else if (msg.method && eventHandlers.has(msg.method)) {
          eventHandlers.get(msg.method)!(msg.params)
        }
      } catch { /* ignore malformed messages */ }
    })

    ws.on('error', reject)
  })
}

export interface CdpEvalResult {
  value?: unknown
  error?: string
}

export async function cdpEval(
  send: CdpSend,
  expression: string,
  opts: { awaitPromise?: boolean; returnByValue?: boolean } = {},
): Promise<CdpEvalResult> {
  const { awaitPromise = false, returnByValue = true } = opts
  const r = await send('Runtime.evaluate', { expression, awaitPromise, returnByValue }) as {
    result?: { value?: unknown }
    exceptionDetails?: { text?: string; exception?: { description?: string } }
  }
  if (r?.exceptionDetails) {
    const ex = r.exceptionDetails
    const msg = ex.exception?.description ?? ex.text ?? 'Unknown evaluation error'
    return { error: msg }
  }
  return { value: r?.result?.value }
}
