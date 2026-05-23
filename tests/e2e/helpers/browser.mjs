import { api, get, interact } from './api.mjs'

export const launchBrowser = (leaseId, url) => interact(leaseId, '/api/interact/browser', { url })
export const closeBrowser = (leaseId, pid) => api('/api/interact/close-browser', { leaseId, pid })
export const focusBrowser = (leaseId, pid) => api('/api/interact/focus-browser', { leaseId, pid })
export const navigate = (leaseId, url) => interact(leaseId, '/api/interact/navigate', { url })
export const click = (leaseId, x, y, button, clickCount, method) => interact(leaseId, '/api/interact/click', { x, y, ...(button != null ? { button } : {}), ...(clickCount != null ? { clickCount } : {}), ...(method != null ? { method } : {}) })
export const clickSelector = (leaseId, selector, textMatch) => interact(leaseId, '/api/interact/click-selector', { selector, ...(textMatch ? { textMatch } : {}) })
export const focusSelector = (leaseId, selector, nth = 0) => interact(leaseId, '/api/interact/focus-selector', { selector, nth })
export const typeText = (leaseId, text, method) => interact(leaseId, '/api/interact/type', { text, ...(method ? { method } : {}) })
export const pressKey = (leaseId, key) => interact(leaseId, '/api/interact/key', { key })
export const screenshot = (leaseId, filename) => interact(leaseId, '/api/interact/screenshot', { ...(filename ? { filename } : {}) })

export async function getWindowState(leaseId) {
  const { status, body } = await get(`/api/interact/window-state/${leaseId}`)
  if (status !== 200) throw new Error(`window-state failed (${status}): ${JSON.stringify(body)}`)
  return body
}

export async function resizeBrowser(leaseId, width, height, state) {
  return interact(leaseId, '/api/interact/resize', {
    ...(width != null ? { width } : {}),
    ...(height != null ? { height } : {}),
    ...(state != null ? { state } : {}),
  })
}

export const ocrLocate = (leaseId, query, matchMode = 'exact') =>
  interact(leaseId, '/api/interact/ocr-locate', { query, matchMode })

export const evalJs = (leaseId, expression, awaitPromise) =>
  interact(leaseId, '/api/interact/eval-js', { expression, ...(awaitPromise != null ? { awaitPromise } : {}) })

export const querySelector = (leaseId, selector, attribute) =>
  interact(leaseId, '/api/interact/query-selector', { selector, ...(attribute ? { attribute } : {}) })

export const waitForSelector = (leaseId, selector, timeoutMs, visible) =>
  interact(leaseId, '/api/interact/wait-for-selector', {
    selector,
    ...(timeoutMs != null ? { timeoutMs } : {}),
    ...(visible != null ? { visible } : {}),
  })

export const waitForNavigation = (leaseId, timeoutMs, fromUrl) =>
  interact(leaseId, '/api/interact/wait-for-navigation', {
    ...(timeoutMs != null ? { timeoutMs } : {}),
    ...(fromUrl != null ? { fromUrl } : {}),
  })

export const screenshotRegion = (leaseId, x, y, width, height, scale, filename) =>
  interact(leaseId, '/api/interact/screenshot-region', {
    x, y, width, height,
    ...(scale != null ? { scale } : {}),
    ...(filename != null ? { filename } : {}),
  })
