import type pg from 'pg'

export type Hit = {
  id: string
  title: string
  body: string
  rank: number
  passages: string[]
}

export function passagesFor(body: string, question: string) {
  const words = question
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 2)
  const parts = body
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .filter(Boolean)
  const matched = parts.filter((part) => words.some((word) => part.toLowerCase().includes(word)))
  return (matched.length ? matched : parts).slice(0, 3).map((part) => part.slice(0, 500))
}

export async function searchDocs(pool: pg.Pool, userId: string, question: string) {
  const result = await pool.query<Hit>(
    `SELECT id, title, body, ts_rank(search, query) AS rank
     FROM documents, websearch_to_tsquery('english', $2) query
     WHERE user_id = $1 AND search @@ query
     ORDER BY rank DESC
     LIMIT 6`,
    [userId, question],
  )
  return result.rows.map((row) => ({
    id: row.id,
    title: row.title,
    rank: Number(row.rank),
    passages: passagesFor(row.body, question),
  }))
}
