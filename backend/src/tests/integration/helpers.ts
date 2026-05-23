import pg from 'pg'
import { readFileSync, unlinkSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const { Pool } = pg
const __dirname = dirname(fileURLToPath(import.meta.url))

export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://vncpool:vncpool@localhost:5436/vncpool'

export const BASE_URL = process.env.TEST_BASE_URL ?? `http://127.0.0.1:${process.env.PORT ?? '7200'}`

let testPool: pg.Pool | null = null

export function getTestPool(): pg.Pool {
  if (!testPool) {
    testPool = new Pool({ connectionString: TEST_DATABASE_URL })
  }
  return testPool
}

export async function resetDb(): Promise<void> {
  const db = getTestPool()
  // Kill any tracked Xvfb processes and clean lock files before wiping rows
  const { rows } = await db.query<{ pid: number; display_number: number }>('SELECT pid, display_number FROM displays')
  for (const row of rows) {
    try { process.kill(row.pid, 'SIGKILL') } catch { /* already dead */ }
    // Clean up X lock files immediately — SIGKILL doesn't remove them
    for (const filePath of [
      `/tmp/.X${row.display_number}-lock`,
      `/tmp/.X11-unix/X${row.display_number}`,
    ]) {
      try { unlinkSync(filePath) } catch { /* already gone */ }
    }
  }
  await db.query('DELETE FROM displays')
  await db.query('DELETE FROM displays_archive')
}

export async function closeTestPool(): Promise<void> {
  if (testPool) {
    await testPool.end()
    testPool = null
  }
}

export async function post(path: string, body?: unknown): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${BASE_URL}${path}`, {
    method: 'POST',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined,
  })
  return { status: res.status, body: await res.json() }
}

export async function get(path: string): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${BASE_URL}${path}`)
  return { status: res.status, body: await res.json() }
}

export async function del(path: string): Promise<{ status: number; body: unknown }> {
  const res = await fetch(`${BASE_URL}${path}`, { method: 'DELETE' })
  return { status: res.status, body: await res.json() }
}
