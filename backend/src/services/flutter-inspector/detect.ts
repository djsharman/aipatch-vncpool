import { execFile } from 'child_process'
import { promisify } from 'util'

const execFileAsync = promisify(execFile)

export async function getAppWindowGeometry(displayNumber: number): Promise<{ x: number; y: number; width: number; height: number }> {
  const env = { ...process.env, DISPLAY: `:${displayNumber}` }
  try {
    const { stdout: wmList } = await execFileAsync('wmctrl', ['-l', '-G'], { env })
    const lines = wmList.trim().split('\n').filter(Boolean)
    if (lines.length === 0) throw new Error('No windows found')
    const firstWindow = lines[0].split(/\s+/)
    return {
      x: parseInt(firstWindow[2], 10),
      y: parseInt(firstWindow[3], 10),
      width: parseInt(firstWindow[4], 10),
      height: parseInt(firstWindow[5], 10),
    }
  } catch {
    return { x: 0, y: 0, width: 1920, height: 1080 }
  }
}

async function scanFlutterCmdlines(displayNumber: number): Promise<string> {
  const { stdout } = await execFileAsync('bash', ['-c',
    `for pid in /proc/[0-9]*/environ; do
      if grep -ql "DISPLAY=:${displayNumber}" "$pid" 2>/dev/null; then
        dir=$(dirname "$pid")
        cmdline=$(tr '\\0' ' ' < "$dir/cmdline" 2>/dev/null)
        if echo "$cmdline" | grep -q "observatory\\|vm-service"; then
          echo "$cmdline"
        fi
      fi
    done`,
  ], { timeout: 5000 })
  return stdout
}

async function scanFlutterFds(displayNumber: number): Promise<string> {
  const { stdout } = await execFileAsync('bash', ['-c',
    `for pid in /proc/[0-9]*/environ; do
      if grep -ql "DISPLAY=:${displayNumber}" "$pid" 2>/dev/null; then
        dir=$(dirname "$pid")
        fd_dir="$dir/fd"
        if [ -d "$fd_dir" ]; then
          for fd in "$fd_dir"/*; do
            target=$(readlink "$fd" 2>/dev/null)
            if echo "$target" | grep -q "dart\\|flutter"; then
              echo "$target"
            fi
          done
        fi
      fi
    done`,
  ], { timeout: 5000 })
  return stdout
}

export async function detectVmServiceUri(displayNumber: number): Promise<string | null> {
  try {
    const stdout = await scanFlutterCmdlines(displayNumber)
    const portMatch = stdout.match(/--observatory-port[= ](\d+)/)
    if (portMatch) return `ws://127.0.0.1:${portMatch[1]}/ws`

    try {
      const logOutput = await scanFlutterFds(displayNumber)
      const uriMatch = logOutput.match(/(?:http|ws):\/\/127\.0\.0\.1:\d+\/[a-zA-Z0-9_/]+/)
      if (uriMatch) {
        const uri = uriMatch[0]
        return uri.replace(/^http/, 'ws').replace(/\/?$/, '/ws')
      }
    } catch { /* scanning failed */ }

    return null
  } catch {
    return null
  }
}
