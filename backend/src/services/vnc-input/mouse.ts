import { execFile } from 'child_process'
import { promisify } from 'util'
import { env, focusWindow } from './focus.js'

const execFileAsync = promisify(execFile)

export async function vncClick(displayNumber: number, x: number, y: number, button = 1): Promise<void> {
  const e = env(displayNumber)
  await focusWindow(displayNumber)
  await execFileAsync('xdotool', [
    'mousemove', String(Math.round(x)), String(Math.round(y)),
    'click', String(button),
  ], { env: e })
}

export async function vncDrag(
  displayNumber: number,
  x1: number, y1: number,
  x2: number, y2: number,
  durationMs = 300,
): Promise<void> {
  const e = env(displayNumber)
  await focusWindow(displayNumber)

  const steps = Math.max(10, Math.round(durationMs / 16))
  const stepDelay = durationMs / steps / 1000

  // Single xdotool invocation so button state is maintained throughout.
  // Separate processes lose the mousedown state, so Flutter/GTK apps don't
  // recognise the gesture as a drag.
  const args: string[] = [
    'mousemove', String(Math.round(x1)), String(Math.round(y1)),
    'mousedown', '1',
  ]
  for (let i = 1; i <= steps; i++) {
    const xi = Math.round(x1 + (x2 - x1) * (i / steps))
    const yi = Math.round(y1 + (y2 - y1) * (i / steps))
    args.push('sleep', String(stepDelay), 'mousemove', String(xi), String(yi))
  }
  args.push('mouseup', '1')

  await execFileAsync('xdotool', args, { env: e, timeout: durationMs + 5000 })
}

export async function vncScroll(
  displayNumber: number,
  x: number, y: number,
  direction: 'up' | 'down',
  clicks = 3,
): Promise<void> {
  const e = env(displayNumber)
  await focusWindow(displayNumber)
  const button = direction === 'up' ? '4' : '5'
  await execFileAsync('xdotool', [
    'mousemove', String(Math.round(x)), String(Math.round(y)),
    'click', '--repeat', String(clicks), '--delay', '50', button,
  ], { env: e })
}

/** GTK/Flutter apps need X11-level events (not raw kernel input) for
 *  multi-click gestures like double-tap, so uinput cannot be used here. */
export async function vncClickMulti(
  displayNumber: number,
  x: number, y: number,
  button: number,
  clickCount: number,
): Promise<void> {
  const e = env(displayNumber)
  await focusWindow(displayNumber)
  await execFileAsync('xdotool', [
    'mousemove', String(Math.round(x)), String(Math.round(y)),
    'click', '--repeat', String(clickCount), '--delay', '50', String(button),
  ], { env: e })
}
