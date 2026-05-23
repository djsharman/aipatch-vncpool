import pg from 'pg'
import { readFileSync, readdirSync } from 'fs'
import { fileURLToPath } from 'url'
import { dirname, join } from 'path'

const { Pool } = pg

const __dirname = dirname(fileURLToPath(import.meta.url))

let pool: pg.Pool | null = null

export function getPool(): pg.Pool {
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL ?? 'postgresql://vncpool:vncpool@localhost:5436/vncpool',
    })
  }
  return pool
}

export async function runMigrations(): Promise<void> {
  const db = getPool()
  const migrationsDir = join(__dirname, 'migrations')
  const files = readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort()
  for (const file of files) {
    const sql = readFileSync(join(migrationsDir, file), 'utf8')
    await db.query(sql)
  }
  console.log('[db] migrations applied')
}

/**
 * Atomically claim the lowest available display number.
 * Uses SELECT FOR UPDATE on display_counter to serialize concurrent checkouts.
 * Inserts a placeholder row (pid=0) into displays to reserve the number,
 * then returns it. Caller must UPDATE with real PIDs after spawning,
 * or DELETE the row if spawn fails.
 */
export async function claimDisplayNumber(
  maxConcurrent: number,
  leaseId: string,
  expiresAt: Date,
  noExpiry = false,
): Promise<number> {
  const displayBase = parseInt(process.env.DISPLAY_BASE ?? '1000')
  const db = getPool()
  const client = await db.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT 1 FROM display_counter WHERE id = 1 FOR UPDATE')
    const { rows } = await client.query<{ next_display: number }>(
      `SELECT s AS next_display
       FROM generate_series($1::int, $1::int + $2::int - 1) s
       WHERE NOT EXISTS (SELECT 1 FROM displays WHERE display_number = s)
       ORDER BY s LIMIT 1`,
      [displayBase, maxConcurrent]
    )
    if (rows.length === 0) {
      await client.query('ROLLBACK')
      throw new Error('No display numbers available')
    }
    const displayNumber = rows[0].next_display
    await client.query(
      `INSERT INTO displays (display_number, pid, lease_id, expires_at, no_expiry)
       VALUES ($1, 0, $2, $3, $4)`,
      [displayNumber, leaseId, expiresAt, noExpiry]
    )
    await client.query('COMMIT')
    return displayNumber
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end()
    pool = null
  }
}
