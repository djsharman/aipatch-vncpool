import type { FastifyReply } from 'fastify'
import { getCdpTarget, withCdp, cdpEval } from '../../services/cdp.js'
import { validateLeaseAndBrowser } from './common.js'

export async function handleEvalJs(
  body: { leaseId: string; expression: string; awaitPromise?: boolean; pid?: number },
  reply: FastifyReply,
) {
  const { leaseId, expression, awaitPromise = true, pid } = body
  if (typeof expression !== 'string' || expression.length === 0) {
    return reply.code(400).send({ error: 'expression is required' })
  }
  const browser = validateLeaseAndBrowser(leaseId, pid, reply)
  if (!browser) return
  try {
    const wsUrl = await getCdpTarget(browser.debugPort)
    const out = await withCdp(wsUrl, async (send) =>
      cdpEval(send, expression, { awaitPromise, returnByValue: true }))
    if (out.error) return reply.code(400).send({ ok: false, error: out.error })
    return reply.code(200).send({ ok: true, value: out.value })
  } catch (err) {
    return reply.code(500).send({ error: 'eval-js failed', details: String(err) })
  }
}

function buildQuerySelectorExpr(selector: string, attribute?: string): string {
  return `(function(){
    const sel = ${JSON.stringify(selector)};
    const attr = ${attribute !== undefined ? JSON.stringify(attribute) : 'null'};
    const els = document.querySelectorAll(sel);
    if (els.length === 0) return { exists: false, count: 0 };
    const el = els[0];
    const out = {
      exists: true,
      count: els.length,
      text: (el.textContent || '').trim(),
    };
    if ('value' in el) out.value = el.value;
    if (attr !== null) out.attribute = el.getAttribute(attr);
    const r = el.getBoundingClientRect();
    out.visible = r.width > 0 && r.height > 0;
    return out;
  })()`
}

export async function handleQuerySelector(
  body: { leaseId: string; selector: string; attribute?: string; pid?: number },
  reply: FastifyReply,
) {
  const { leaseId, selector, attribute, pid } = body
  if (typeof selector !== 'string' || selector.length === 0) {
    return reply.code(400).send({ error: 'selector is required' })
  }
  const browser = validateLeaseAndBrowser(leaseId, pid, reply)
  if (!browser) return
  try {
    const wsUrl = await getCdpTarget(browser.debugPort)
    const result = await withCdp(wsUrl, async (send) =>
      cdpEval(send, buildQuerySelectorExpr(selector, attribute), { returnByValue: true }))
    if (result.error) return reply.code(500).send({ error: 'query-selector failed', details: result.error })
    return reply.code(200).send({ ok: true, ...(result.value as object) })
  } catch (err) {
    return reply.code(500).send({ error: 'query-selector failed', details: String(err) })
  }
}
