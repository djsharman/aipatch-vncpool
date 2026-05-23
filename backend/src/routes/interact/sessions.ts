import { rmSync } from 'fs'

export interface BrowserSession { debugPort: number; pid: number; userDataDir: string }
export const browserSessions = new Map<string, Map<number, BrowserSession>>()

export function cleanupBrowser(leaseId: string): void {
  const sessions = browserSessions.get(leaseId)
  if (!sessions) return
  browserSessions.delete(leaseId)
  for (const session of sessions.values()) {
    try { process.kill(session.pid, 'SIGTERM') } catch { /* already dead */ }
    try { rmSync(session.userDataDir, { recursive: true, force: true }) } catch { /* already gone */ }
  }
}

export function resolveBrowser(leaseId: string, pid?: number): BrowserSession | undefined {
  const sessions = browserSessions.get(leaseId)
  if (!sessions || sessions.size === 0) return undefined
  if (pid !== undefined) return sessions.get(pid)
  if (sessions.size === 1) return sessions.values().next().value!
  return undefined
}

export function browserError(leaseId: string, pid?: number): string {
  const sessions = browserSessions.get(leaseId)
  if (!sessions || sessions.size === 0) return 'No browser active for this lease — call launch_browser first'
  if (pid !== undefined) return `No browser with pid ${pid} for this lease`
  if (sessions.size > 1) return `Multiple browsers active (pids: ${Array.from(sessions.keys()).join(', ')}). Specify pid to target one.`
  return 'No browser active for this lease'
}

export interface AppSession { pid: number; binary: string }
export const appSessions = new Map<string, AppSession>()

export function cleanupApp(leaseId: string): void {
  const session = appSessions.get(leaseId)
  if (!session) return
  appSessions.delete(leaseId)
  try { process.kill(-session.pid, 'SIGTERM') } catch { /* already dead */ }
}
