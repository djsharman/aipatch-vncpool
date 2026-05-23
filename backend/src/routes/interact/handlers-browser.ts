import type { FastifyReply } from 'fastify'
import { UUID_RE } from './util.js'
import { resolveBrowser, browserError } from './sessions.js'
import { getCdpTarget, withCdp, clickElementBySelector } from './cdp.js'

export { handleLaunchBrowser, handleCloseBrowser, handleFocusBrowser, type LaunchBrowserBody } from './handlers-browser-lifecycle.js'

export interface NavigateBody { leaseId: string; url: string; pid?: number }

export async function handleNavigate(body: NavigateBody, reply: FastifyReply) {
  const { leaseId, url, pid } = body
  if (!UUID_RE.test(leaseId)) return reply.code(400).send({ error: 'Invalid leaseId' })
  const browser = resolveBrowser(leaseId, pid)
  if (!browser) return reply.code(400).send({ error: browserError(leaseId, pid) })
  try {
    const wsUrl = await getCdpTarget(browser.debugPort)
    await withCdp(wsUrl, async (send) => { await send('Page.navigate', { url }) })
    return reply.code(200).send({ ok: true })
  } catch (err) {
    return reply.code(500).send({ error: 'navigate failed', details: String(err) })
  }
}

export interface ClickSelectorBody { leaseId: string; selector: string; textMatch?: string; pid?: number }

export async function handleClickSelector(body: ClickSelectorBody, reply: FastifyReply) {
  const { leaseId, selector, textMatch, pid } = body
  if (!UUID_RE.test(leaseId)) return reply.code(400).send({ error: 'Invalid leaseId' })
  const browser = resolveBrowser(leaseId, pid)
  if (!browser) return reply.code(400).send({ error: browserError(leaseId, pid) })
  try {
    await clickElementBySelector(browser, selector, textMatch)
    return reply.code(200).send({ ok: true })
  } catch (err) {
    return reply.code(500).send({ error: 'click-selector failed', details: String(err) })
  }
}

export interface FocusSelectorBody { leaseId: string; selector: string; nth?: number; pid?: number }

export async function handleFocusSelector(body: FocusSelectorBody, reply: FastifyReply) {
  const { leaseId, selector, nth = 0, pid } = body
  if (!UUID_RE.test(leaseId)) return reply.code(400).send({ error: 'Invalid leaseId' })
  const browser = resolveBrowser(leaseId, pid)
  if (!browser) return reply.code(400).send({ error: browserError(leaseId, pid) })
  try {
    const wsUrl = await getCdpTarget(browser.debugPort)
    await withCdp(wsUrl, async (send) => {
      const result = await send('Runtime.evaluate', {
        expression: `(function(){const el=document.querySelectorAll(${JSON.stringify(selector)})[${nth}];if(!el)return false;el.focus();return true})()`,
        returnByValue: true,
      }) as { result?: { value?: boolean } }
      if (!result?.result?.value) throw new Error(`Element not found: ${selector}`)
    })
    return reply.code(200).send({ ok: true })
  } catch (err) {
    return reply.code(500).send({ error: 'focus-selector failed', details: String(err) })
  }
}
