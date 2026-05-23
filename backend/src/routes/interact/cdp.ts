import WebSocket from 'ws'
import type { BrowserSession } from './sessions.js'

export type CdpSendFn = (method: string, params: object) => Promise<unknown>

export async function getCdpTarget(debugPort: number): Promise<string> {
  const res = await fetch(`http://127.0.0.1:${debugPort}/json/list`)
  const targets = await res.json() as Array<{ webSocketDebuggerUrl?: string; type: string }>
  const page = targets.find(t => t.type === 'page')
  if (!page?.webSocketDebuggerUrl) throw new Error('No page target found in Chrome DevTools')
  return page.webSocketDebuggerUrl
}

export async function withCdp(wsUrl: string, fn: (send: CdpSendFn) => Promise<void>): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const ws = new WebSocket(wsUrl)
    let cmdId = 1
    const pending = new Map<number, (result: unknown) => void>()

    ws.on('open', async () => {
      const send: CdpSendFn = (method, params) => new Promise((res) => {
        const id = cmdId++
        pending.set(id, res)
        ws.send(JSON.stringify({ id, method, params }))
      })
      try {
        await fn(send)
        resolve()
      } catch (e) {
        reject(e)
      } finally {
        ws.close()
      }
    })

    ws.on('message', (data: Buffer | string) => {
      try {
        const msg = JSON.parse(String(data)) as { id?: number; result?: unknown }
        if (msg.id !== undefined && pending.has(msg.id)) {
          pending.get(msg.id)!(msg.result)
          pending.delete(msg.id)
        }
      } catch { /* ignore malformed messages */ }
    })

    ws.on('error', reject)
  })
}

export async function cdpType(debugPort: number, text: string): Promise<void> {
  const wsUrl = await getCdpTarget(debugPort)
  await withCdp(wsUrl, async (send) => {
    await send('Runtime.evaluate', { expression: 'document.activeElement.focus()' })
    for (const char of text) {
      await send('Input.dispatchKeyEvent', { type: 'char', text: char, unmodifiedText: char })
    }
  })
}

export async function cdpClick(browser: BrowserSession, x: number, y: number, button: number, clickCount: number): Promise<void> {
  const wsUrl = await getCdpTarget(browser.debugPort)
  const cdpButton = button === 1 ? 'left' : button === 2 ? 'middle' : 'right'
  await withCdp(wsUrl, async (send) => {
    const base = { x, y, button: cdpButton, modifiers: 0, pointerType: 'mouse' as const }
    await send('Input.dispatchMouseEvent', { ...base, type: 'mouseMoved', buttons: 0 })
    for (let i = 1; i <= clickCount; i++) {
      await send('Input.dispatchMouseEvent', { ...base, type: 'mousePressed', clickCount: i, buttons: 1 })
      await send('Input.dispatchMouseEvent', { ...base, type: 'mouseReleased', clickCount: i, buttons: 0 })
    }
  })
}

export async function clickElementBySelector(browser: BrowserSession, selector: string, textMatch?: string): Promise<void> {
  const wsUrl = await getCdpTarget(browser.debugPort)
  await withCdp(wsUrl, async (send) => {
    const expr = textMatch
      ? `Array.from(document.querySelectorAll(${JSON.stringify(selector)})).find(e => e.textContent.includes(${JSON.stringify(textMatch)}))`
      : `document.querySelector(${JSON.stringify(selector)})`
    const found = await send('Runtime.evaluate', {
      expression: `(function(){
        const el = ${expr};
        if (!el) return null;
        el.scrollIntoView({block:'center'});
        const r = el.getBoundingClientRect();
        return {x: Math.round(r.x + r.width/2), y: Math.round(r.y + r.height/2)};
      })()`,
      returnByValue: true,
    }) as { result?: { value?: { x: number; y: number } | null } }
    const pos = found?.result?.value
    if (!pos) throw new Error(`Element not found: ${selector}${textMatch ? ` (text: ${textMatch})` : ''}`)
    const base = { x: pos.x, y: pos.y, button: 'left', modifiers: 0, pointerType: 'mouse' }
    await send('Input.dispatchMouseEvent', { ...base, type: 'mouseMoved', buttons: 0 })
    await send('Input.dispatchMouseEvent', { ...base, type: 'mousePressed', clickCount: 1, buttons: 1 })
    await send('Input.dispatchMouseEvent', { ...base, type: 'mouseReleased', clickCount: 1, buttons: 0 })
    await send('Runtime.evaluate', { expression: `(${expr})?.click()` })
  })
}
