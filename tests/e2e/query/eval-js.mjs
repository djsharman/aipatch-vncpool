import { api, evalJs, section, assert, assertEqual } from '../helpers.mjs'

export async function runEvalJsTests(leaseId) {
  section('eval_js — primitive return')
  {
    const res = await evalJs(leaseId, '1 + 2')
    assertEqual(res.value, 3, 'returns 3 for 1 + 2')
  }

  section('eval_js — read location.href')
  {
    const res = await evalJs(leaseId, 'location.href')
    assert(typeof res.value === 'string' && res.value.length > 0, `location.href is a non-empty string (${res.value})`)
  }

  section('eval_js — async expression with awaitPromise')
  {
    const res = await evalJs(leaseId, '(async () => { return 42 })()')
    assertEqual(res.value, 42, 'async IIFE resolves to 42')
  }

  section('eval_js — DOM read')
  {
    const res = await evalJs(leaseId, 'document.querySelectorAll("*").length > 0')
    assertEqual(res.value, true, 'page has DOM nodes')
  }

  section('eval_js — syntax error surfaces cleanly')
  {
    const { status, body } = await api('/api/interact/eval-js', { leaseId, expression: 'this is not valid js {' })
    assertEqual(status, 400, 'returns 400 for bad expression')
    assert(typeof body.error === 'string', 'error message present')
  }

  section('eval_js — missing expression')
  {
    const { status } = await api('/api/interact/eval-js', { leaseId })
    assertEqual(status, 400, 'returns 400 when expression missing')
  }
}
