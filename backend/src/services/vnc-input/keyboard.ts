import { execFile, spawn } from 'child_process'
import { promisify } from 'util'
import { env, focusWindow } from './focus.js'

const execFileAsync = promisify(execFile)

export async function vncKey(displayNumber: number, key: string): Promise<void> {
  const e = env(displayNumber)
  await execFileAsync('xdotool', ['key', '--clearmodifiers', key], { env: e })
}

export async function vncType(displayNumber: number, text: string): Promise<void> {
  const e = env(displayNumber)
  await focusWindow(displayNumber)
  await execFileAsync('xdotool', ['type', '--clearmodifiers', '--delay', '50', text], { env: e })
}

/** Type via clipboard paste — write to X clipboard then send a paste keystroke */
export async function vncTypeClipboard(displayNumber: number, text: string, pasteKey = 'ctrl+v'): Promise<void> {
  const e = env(displayNumber)
  await focusWindow(displayNumber)

  // xclip becomes the clipboard selection owner and must stay alive to serve
  // paste requests. -loops 1 → exits after one paste event. Don't await exit
  // (it won't exit until after paste).
  const proc = spawn('xclip', ['-selection', 'clipboard', '-loops', '1'], {
    env: e,
    stdio: ['pipe', 'ignore', 'ignore'],
  })
  proc.stdin!.write(text)
  proc.stdin!.end()
  proc.unref()

  await new Promise(r => setTimeout(r, 100))
  await execFileAsync('xdotool', ['key', '--clearmodifiers', pasteKey], { env: e })
  await new Promise(r => setTimeout(r, 200))
}
