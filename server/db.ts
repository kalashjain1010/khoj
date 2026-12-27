import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const schema = readFileSync(fileURLToPath(new URL('./schema.sql', import.meta.url)), 'utf8')

export function openPool(url = process.env.DATABASE_URL || 'postgres://localhost:5432/khoj') {
  return new pg.Pool({ connectionString: url })
}

export async function migrate(pool: pg.Pool) {
  await pool.query(schema)
}
