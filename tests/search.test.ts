import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, describe, it } from 'node:test'
import { hashPassword } from '../server/auth.ts'
import { migrate, openPool } from '../server/db.ts'
import { passagesFor, searchDocs } from '../server/search.ts'

const pool = openPool(process.env.DATABASE_URL || 'postgres://localhost:5432/khoj_test')

describe('search', () => {
  const owner = randomUUID()
  const other = randomUUID()

  before(async () => {
    await migrate(pool)
    await pool.query(`DELETE FROM users WHERE email LIKE '%@khoj.test'`)
    await pool.query(`INSERT INTO users (id, email, password_hash, name) VALUES ($1, 'owner@khoj.test', $2, 'Owner')`, [
      owner,
      hashPassword('password1'),
    ])
    await pool.query(`INSERT INTO users (id, email, password_hash, name) VALUES ($1, 'other@khoj.test', $2, 'Other')`, [
      other,
      hashPassword('password1'),
    ])
    await pool.query(`INSERT INTO documents (id, user_id, title, body) VALUES ($1,$2,$3,$4)`, [
      randomUUID(),
      owner,
      'Refunds',
      'A guest can cancel up to 24 hours before the session and get the fee back.',
    ])
    await pool.query(`INSERT INTO documents (id, user_id, title, body) VALUES ($1,$2,$3,$4)`, [
      randomUUID(),
      other,
      'Secret refunds',
      'This refund note belongs to someone else.',
    ])
  })

  after(async () => {
    await pool.end()
  })

  it('finds the owner document and hides the other library', async () => {
    const hits = await searchDocs(pool, owner, 'refund fee')
    assert.equal(hits.length, 1)
    assert.equal(hits[0].title, 'Refunds')
    const hidden = await searchDocs(pool, other, '24 hours')
    assert.equal(hidden.length, 0)
  })

  it('keeps the matching paragraph', () => {
    const passages = passagesFor('Hours are short.\n\nRefunds close after 24 hours.', 'refund')
    assert.equal(passages[0], 'Refunds close after 24 hours.')
  })
})
