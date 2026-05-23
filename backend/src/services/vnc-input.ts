/**
 * Input injection for vncPool displays using xdotool + wmctrl.
 *
 * wmctrl activates the target window first (ensuring focus), then xdotool
 * sends mouse/keyboard events via XTEST. No --sync flag — it causes hangs
 * on headless displays.
 */

export { vncClick, vncDrag, vncScroll, vncClickMulti } from './vnc-input/mouse.js'
export { vncKey, vncType, vncTypeClipboard } from './vnc-input/keyboard.js'

export function cleanupVncInput(_displayNumber: number): void {
  /* xdotool holds no state — nothing to clean up */
}
