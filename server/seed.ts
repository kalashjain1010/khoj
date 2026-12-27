import { randomUUID } from 'node:crypto'
import { hashPassword } from './auth.ts'
import { migrate, openPool } from './db.ts'

const pool = openPool()
await migrate(pool)

const existing = await pool.query(`SELECT id FROM users WHERE email = 'nia@khoj.local'`)
if (!existing.rows[0]) {
  const userId = randomUUID()
  await pool.query(`INSERT INTO users (id, email, password_hash, name) VALUES ($1, 'nia@khoj.local', $2, 'Nia')`, [
    userId,
    hashPassword('khoj-demo'),
  ])
  const docs = [
    [
      'Studio hours',
      'The studio is open Monday to Saturday, 10:00 to 18:00.\n\nSunday is closed. A portrait session lasts 45 minutes, with 15 minutes after it before the next booking.',
    ],
    [
      'Refunds',
      'A guest can cancel up to 24 hours before the session and get the fee back.\n\nInside 24 hours the slot is released, but the fee stays with the studio.',
    ],
    [
      'Print sizes',
      'Finished portraits are delivered as 8x10 and 5x7 prints.\n\nA larger 16x20 print is available if the guest asks before the session.',
    ],
  ]
  for (const [title, body] of docs) {
    await pool.query(`INSERT INTO documents (id, user_id, title, body) VALUES ($1,$2,$3,$4)`, [
      randomUUID(),
      userId,
      title,
      body,
    ])
  }
}

await pool.end()
console.log('Seeded Nia. Sign in as nia@khoj.local / khoj-demo')
