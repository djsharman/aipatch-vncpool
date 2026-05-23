import { api, evalJs, querySelector, waitForSelector, section, assert, assertEqual } from '../helpers.mjs'

export async function runSelectorTests(leaseId) {
  section('query_selector — element on page')
  {
    const res = await querySelector(leaseId, 'body')
    assertEqual(res.exists, true, 'body exists')
    assertEqual(res.count, 1, 'exactly one body')
    assertEqual(res.visible, true, 'body is visible')
  }

  section('query_selector — element missing')
  {
    const res = await querySelector(leaseId, '.no-such-element-xyz-123')
    assertEqual(res.exists, false, 'missing element reports exists:false')
    assertEqual(res.count, 0, 'count is 0')
  }

  section('query_selector — does not change focused element')
  {
    await evalJs(leaseId, 'document.body.tabIndex=0; document.body.focus(); null')
    const beforeTag = await evalJs(leaseId, 'document.activeElement.tagName')
    await querySelector(leaseId, 'html')
    const afterTag = await evalJs(leaseId, 'document.activeElement.tagName')
    assertEqual(afterTag.value, beforeTag.value, 'focused element unchanged after query_selector')
  }

  section('query_selector — with attribute')
  {
    const res = await querySelector(leaseId, 'html', 'lang')
    assertEqual(res.exists, true, 'html exists')
    assert('attribute' in res, 'attribute field present in response')
  }

  section('wait_for_selector — immediate hit')
  {
    const start = Date.now()
    const res = await waitForSelector(leaseId, 'body', 2000)
    const elapsed = Date.now() - start
    assertEqual(res.ok, true, 'found body')
    assert(elapsed < 1500, `returned quickly for already-present selector (${elapsed}ms)`)
  }

  section('wait_for_selector — appears during wait')
  {
    await evalJs(leaseId,
      'setTimeout(() => { const d = document.createElement("div"); d.className = "e2e-late"; document.body.appendChild(d); }, 400); null'
    )
    const start = Date.now()
    const res = await waitForSelector(leaseId, '.e2e-late', 3000)
    const elapsed = Date.now() - start
    assertEqual(res.ok, true, 'found delayed selector')
    assert(elapsed < 2500, `returned within reasonable window (${elapsed}ms)`)
    await evalJs(leaseId, 'document.querySelectorAll(".e2e-late").forEach(e => e.remove()); null')
  }

  section('wait_for_selector — times out')
  {
    const start = Date.now()
    const { status, body } = await api('/api/interact/wait-for-selector', {
      leaseId, selector: '.never-appears-xyz', timeoutMs: 500,
    })
    const elapsed = Date.now() - start
    assertEqual(status, 408, 'returns 408 on timeout')
    assertEqual(body.found, false, 'found:false in body')
    assert(elapsed >= 500 && elapsed < 2000, `waited ~500ms before timeout (${elapsed}ms)`)
  }
}
