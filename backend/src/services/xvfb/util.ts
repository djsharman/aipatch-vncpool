import { unlinkSync } from 'fs'

export const resolution = (): string => process.env.XVFB_RESOLUTION ?? '1920x1080x24'

export function parseResolution(res: string): { width: number; height: number; depth: number } {
  const [w, h, d] = res.split('x').map(Number)
  return { width: w || 1920, height: h || 1080, depth: d || 24 }
}

export function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

export function cleanupXLockFiles(displayNumber: number): void {
  for (const filePath of [
    `/tmp/.X${displayNumber}-lock`,
    `/tmp/.X11-unix/X${displayNumber}`,
  ]) {
    try { unlinkSync(filePath) } catch { /* already gone */ }
  }
}
