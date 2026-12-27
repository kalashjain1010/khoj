import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type pg from 'pg'

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  const hash = scryptSync(password, salt, 32).toString('hex')
  return `${salt}:${hash}`
}

export function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(':')
  if (!salt || !hash) return false
  const next = scryptSync(password, salt, 32)
  const prev = Buffer.from(hash, 'hex')
  return prev.length === next.length && timingSafeEqual(prev, next)
}

export function newToken() {
  return randomBytes(24).toString('hex')
}

export async function createSession(pool: pg.Pool, userId: string) {
  const token = newToken()
  await pool.query(`INSERT INTO sessions (token, user_id, expires_at) VALUES ($1, $2, now() + interval '30 days')`, [
    token,
    userId,
  ])
  return token
}

export async function userFromToken(pool: pg.Pool, token: string | undefined) {
  if (!token) return null
  const result = await pool.query(
    `SELECT u.id, u.email, u.name
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = $1 AND s.expires_at > now()`,
    [token],
  )
  return result.rows[0] ?? null
}
