import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import pg from 'pg'

const schema = readFileSync(fileURLToPath(new URL('./schema.sql', import.meta.url)), 'utf8')

export function openPool(url = process.env.DATABASE_URL || 'postgres://localhost:5432/khoj') {
  const local = /localhost|127\.0\.0\.1/.test(url)
  return new pg.Pool({
    connectionString: url,
    ssl: local ? undefined : { rejectUnauthorized: false },
    options: local ? undefined : '-c search_path=khoj,public',
  })
}

export async function migrate(pool: pg.Pool) {
  const url = process.env.DATABASE_URL || 'postgres://localhost:5432/khoj'
  if (!/localhost|127\.0\.0\.1/.test(url)) await pool.query('CREATE SCHEMA IF NOT EXISTS khoj')
  await pool.query(schema)
}
