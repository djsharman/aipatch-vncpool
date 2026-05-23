import type { FastifyReply } from 'fastify'
import { getCdpTarget, withCdp, cdpEval, type CdpSend, type CdpOn } from '../../services/cdp.js'
import { validateLeaseAndBrowser } from './common.js'

function buildWaitForSelectorExpr(selector: string, timeoutMs: number, visible: boolean): string {
  return `new Promise(function(resolve){
    var sel = ${JSON.stringify(selector)};
    var requireVisible = ${visible ? 'true' : 'false'};
    var deadline = Date.now() + ${Math.max(0, Math.floor(timeoutMs))};
    var done = false;
    function finish(found){
      if (done) return;
      done = true;
      try { obs.disconnect(); } catch (e) {}
      try { clearInterval(iv); } catch (e) {}
      resolve({ found: found });
    }
    function check(){
      if (done) return;
      var el = document.querySelector(sel);
      if (el) {
        if (requireVisible) {
          var r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) return finish(true);
        } else {
          return finish(true);
        }
      }
      if (Date.now() >= deadline) return finish(false);
    }
    var obs = new MutationObserver(check);
    obs.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
    var iv = setInterval(check, 200);
    check();
  })`
}

export async function handleWaitForSelector(
  body: { leaseId: string; selector: string; timeoutMs?: number; visible?: boolean; pid?: number },
  reply: FastifyReply,
) {
  const { leaseId, selector, timeoutMs = 5000, visible = false, pid } = body
  if (typeof selector !== 'string' || selector.length === 0) {
    return reply.code(400).send({ error: 'selector is required' })
  }
  const browser = validateLeaseAndBrowser(leaseId, pid, reply)
  if (!browser) return
  try {
    const wsUrl = await getCdpTarget(browser.debugPort)
    const result = await withCdp(wsUrl, async (send) =>
      cdpEval(send, buildWaitForSelectorExpr(selector, timeoutMs, visible),
        { awaitPromise: true, returnByValue: true }))
    if (result.error) return reply.code(500).send({ error: 'wait-for-selector failed', details: result.error })
    const v = result.value as { found: boolean } | undefined
    const found = v?.found === true
    if (!found) return reply.code(408).send({ ok: false, found: false, error: `Timed out after ${timeoutMs}ms waiting for ${selector}` })
    return reply.code(200).send({ ok: true, found: true })
  } catch (err) {
    return reply.code(500).send({ error: 'wait-for-selector failed', details: String(err) })
  }
}

async function awaitNavigation(send: CdpSend, on: CdpOn, timeoutMs: number, fromUrl?: string): Promise<{ url: string; ok: boolean }> {
  let done = false
  // Until the real URL is read, treat the caller's known URL as the baseline so
  // a redundant same-URL event during the subscribe→read gap is ignored, while a
  // genuine navigation in that gap still resolves.
  let baselineUrl = fromUrl ?? ''
  let resolve!: (r: { url: string; ok: boolean }) => void
  const result = new Promise<{ url: string; ok: boolean }>((res) => { resolve = res })

  const timer = setTimeout(() => {
    if (done) return
    done = true
    resolve({ url: baselineUrl, ok: false })
  }, Math.max(0, Math.floor(timeoutMs)))

  const onNav = (newUrl: string) => {
    if (done || !newUrl || newUrl === baselineUrl) return
    done = true
    clearTimeout(timer)
    resolve({ url: newUrl, ok: true })
  }

  // Subscribe BEFORE enabling + reading the URL. Events only flow after
  // Page.enable resolves, and the listeners are already attached, so a
  // navigation can no longer be lost in the gap that the old read-then-subscribe
  // order exposed under load.
  on('Page.frameNavigated', (params: unknown) => {
    const p = params as { frame?: { parentId?: string; url?: string } }
    if (!p.frame || p.frame.parentId) return
    onNav(p.frame.url ?? '')
  })
  on('Page.navigatedWithinDocument', (params: unknown) => {
    const p = params as { url?: string }
    onNav(p.url ?? '')
  })

  await send('Page.enable')
  const startRead = await cdpEval(send, 'location.href')
  const startUrl = typeof startRead.value === 'string' ? startRead.value : ''
  if (!done) {
    if (fromUrl !== undefined && startUrl !== fromUrl) {
      // The navigation already completed before we enabled events.
      done = true
      clearTimeout(timer)
      resolve({ url: startUrl, ok: true })
    } else {
      baselineUrl = startUrl
    }
  }

  return result
}

export async function handleWaitForNavigation(
  body: { leaseId: string; timeoutMs?: number; fromUrl?: string; pid?: number },
  reply: FastifyReply,
) {
  const { leaseId, timeoutMs = 5000, fromUrl, pid } = body
  const browser = validateLeaseAndBrowser(leaseId, pid, reply)
  if (!browser) return
  try {
    const wsUrl = await getCdpTarget(browser.debugPort)
    const result = await withCdp(wsUrl, async (send, on) =>
      awaitNavigation(send, on, timeoutMs, fromUrl))
    if (!result.ok) {
      return reply.code(408).send({ ok: false, url: result.url, error: `Timed out after ${timeoutMs}ms waiting for navigation` })
    }
    return reply.code(200).send({ ok: true, url: result.url })
  } catch (err) {
    return reply.code(500).send({ error: 'wait-for-navigation failed', details: String(err) })
  }
}
