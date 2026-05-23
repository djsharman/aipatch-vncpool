import type { FastifyInstance } from 'fastify'
import { handleClick, handleType, handleKey, handleDrag, handleScroll,
  type ClickBody, type TypeBody, type KeyBody, type DragBody, type ScrollBody } from './interact/handlers-input.js'
import { handleNavigate, handleClickSelector, handleFocusSelector, handleLaunchBrowser, handleCloseBrowser, handleFocusBrowser,
  type NavigateBody, type ClickSelectorBody, type FocusSelectorBody, type LaunchBrowserBody } from './interact/handlers-browser.js'
import { handleWindowState, handleResize, type ResizeBody } from './interact/handlers-window.js'
import { handleScreenshot, handleScreenshotRegion, type ScreenshotBody, type ScreenshotRegionBody } from './interact/handlers-screen.js'
import { handleFindWindow, handleLaunchApp, handleKillApp, type FindWindowBody, type LaunchAppBody } from './interact/handlers-app.js'

export { cleanupBrowser, cleanupApp, resolveBrowser, browserError } from './interact/sessions.js'

export default async function interactRoute(fastify: FastifyInstance) {
  fastify.post<{ Body: ClickBody }>('/api/interact/click', (req, reply) => handleClick(req.body, reply))
  fastify.post<{ Body: TypeBody }>('/api/interact/type', (req, reply) => handleType(req.body, reply))
  fastify.post<{ Body: KeyBody }>('/api/interact/key', (req, reply) => handleKey(req.body, reply))
  fastify.post<{ Body: NavigateBody }>('/api/interact/navigate', (req, reply) => handleNavigate(req.body, reply))
  fastify.post<{ Body: ClickSelectorBody }>('/api/interact/click-selector', (req, reply) => handleClickSelector(req.body, reply))
  fastify.post<{ Body: FocusSelectorBody }>('/api/interact/focus-selector', (req, reply) => handleFocusSelector(req.body, reply))
  fastify.post<{ Body: LaunchBrowserBody }>('/api/interact/browser', (req, reply) => handleLaunchBrowser(fastify, req.body, reply))
  fastify.get<{ Params: { leaseId: string }; Querystring: { pid?: string } }>('/api/interact/window-state/:leaseId',
    (req, reply) => handleWindowState(req.params.leaseId, req.query.pid, reply))
  fastify.post<{ Body: ResizeBody }>('/api/interact/resize', (req, reply) => handleResize(req.body, reply))
  fastify.post<{ Body: FindWindowBody }>('/api/interact/find-window', (req, reply) => handleFindWindow(req.body, reply))
  fastify.post<{ Body: DragBody }>('/api/interact/drag', (req, reply) => handleDrag(req.body, reply))
  fastify.post<{ Body: ScrollBody }>('/api/interact/scroll', (req, reply) => handleScroll(req.body, reply))
  fastify.post<{ Body: ScreenshotBody }>('/api/interact/screenshot', (req, reply) => handleScreenshot(req.body, reply))
  fastify.post<{ Body: ScreenshotRegionBody }>('/api/interact/screenshot-region', (req, reply) => handleScreenshotRegion(req.body, reply))
  fastify.post<{ Body: LaunchAppBody }>('/api/interact/launch-app', (req, reply) => handleLaunchApp(fastify, req.body, reply))
  fastify.post<{ Body: { leaseId: string } }>('/api/interact/kill-app', (req, reply) => handleKillApp(req.body, reply))
  fastify.post<{ Body: { leaseId: string; pid: number } }>('/api/interact/close-browser', (req, reply) => handleCloseBrowser(req.body, reply))
  fastify.post<{ Body: { leaseId: string; pid: number } }>('/api/interact/focus-browser', (req, reply) => handleFocusBrowser(req.body, reply))
}
