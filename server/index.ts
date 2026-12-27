import { randomUUID } from 'node:crypto'
import { createServer } from 'node:http'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { answerFrom } from './ai.ts'
import { checkPassword, createSession, hashPassword, userFromToken } from './auth.ts'
import { migrate, openPool } from './db.ts'
import { ensureDemo } from './demo.ts'
import { searchDocs } from './search.ts'

const PORT = Number(process.env.PORT || 8791)
const DEV = process.env.KHOJ_DEV === '1'
const ROOT = fileURLToPath(new URL('..', import.meta.url))
const DIST = join(ROOT, 'dist')
const pool = openPool()
await migrate(pool)
await ensureDemo(pool)

class HttpError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
}

function json(res: import('node:http').ServerResponse, status: number, body: unknown, cookie?: string) {
  const headers: Record<string, string> = { 'content-type': 'application/json; charset=utf-8' }
  if (cookie) headers['set-cookie'] = cookie
  res.writeHead(status, headers)
  res.end(JSON.stringify(body))
}

async function readBody(req: import('node:http').IncomingMessage) {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req) {
    size += (chunk as Buffer).length
    if (size > 200_000) throw new HttpError(413, 'Document is too large')
    chunks.push(chunk as Buffer)
  }
  if (!chunks.length) return {}
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>
}

function cookieToken(req: import('node:http').IncomingMessage) {
  const raw = req.headers.cookie ?? ''
  const part = raw
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith('khoj_session='))
  return part?.slice('khoj_session='.length)
}

function sessionCookie(token: string) {
  const secure = process.env.VERCEL ? '; Secure' : ''
  return `khoj_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=2592000${secure}`
}

async function requireUser(req: import('node:http').IncomingMessage) {
  const user = await userFromToken(pool, cookieToken(req))
  if (!user) throw new HttpError(401, 'Sign in first')
  return user as { id: string; email: string; name: string }
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost')
    if (url.pathname.startsWith('/api/')) {
      await route(req, res, url)
      return
    }
    if (DEV) {
      json(res, 404, { error: 'Not found' })
      return
    }
    serveStatic(url.pathname, res)
  } catch (error) {
    if (error instanceof HttpError) {
      json(res, error.status, { error: error.message })
      return
    }
    console.error(error)
    json(res, 500, { error: 'Server error' })
  }
})

async function route(req: import('node:http').IncomingMessage, res: import('node:http').ServerResponse, url: URL) {
  const path = url.pathname
  const method = req.method ?? 'GET'

  if (method === 'POST' && path === '/api/signup') {
    const body = await readBody(req)
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const name = String(body.name ?? '').trim()
    if (!email.includes('@')) throw new HttpError(400, 'Enter an email')
    if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters')
    if (!name) throw new HttpError(400, 'Enter a name')
    const id = randomUUID()
    try {
      await pool.query(`INSERT INTO users (id, email, password_hash, name) VALUES ($1,$2,$3,$4)`, [
        id,
        email,
        hashPassword(password),
        name,
      ])
    } catch (error) {
      if ((error as { code?: string }).code === '23505') throw new HttpError(409, 'Email is taken')
      throw error
    }
    const token = await createSession(pool, id)
    json(res, 200, { ok: true }, sessionCookie(token))
    return
  }

  if (method === 'POST' && path === '/api/login') {
    const body = await readBody(req)
    const email = String(body.email ?? '').trim().toLowerCase()
    const password = String(body.password ?? '')
    const found = await pool.query<{ id: string; password_hash: string }>(
      `SELECT id, password_hash FROM users WHERE email = $1`,
      [email],
    )
    const user = found.rows[0]
    if (!user || !checkPassword(password, user.password_hash)) throw new HttpError(401, 'Email or password is wrong')
    const token = await createSession(pool, user.id)
    json(res, 200, { ok: true }, sessionCookie(token))
    return
  }

  if (method === 'POST' && path === '/api/logout') {
    const token = cookieToken(req)
    if (token) await pool.query(`DELETE FROM sessions WHERE token = $1`, [token])
    json(res, 200, { ok: true }, 'khoj_session=; HttpOnly; Path=/; Max-Age=0')
    return
  }

  if (method === 'GET' && path === '/api/me') {
    json(res, 200, { user: await userFromToken(pool, cookieToken(req)) })
    return
  }

  const user = await requireUser(req)

  if (method === 'GET' && path === '/api/docs') {
    const rows = await pool.query(
      `SELECT id, title, left(body, 180) AS preview, updated_at FROM documents WHERE user_id = $1 ORDER BY updated_at DESC`,
      [user.id],
    )
    json(res, 200, { documents: rows.rows })
    return
  }

  if (method === 'POST' && path === '/api/docs') {
    const body = await readBody(req)
    const title = String(body.title ?? '').trim()
    const text = String(body.body ?? '').trim()
    if (!title || !text) throw new HttpError(400, 'Add a title and some text')
    if (text.length > 80_000) throw new HttpError(400, 'Keep a document under 80,000 characters')
    const id = randomUUID()
    await pool.query(`INSERT INTO documents (id, user_id, title, body) VALUES ($1,$2,$3,$4)`, [id, user.id, title, text])
    json(res, 200, { id })
    return
  }

  const doc = path.match(/^\/api\/docs\/([^/]+)$/)
  if (doc) {
    if (!/^[0-9a-f-]{36}$/i.test(doc[1])) throw new HttpError(404, 'Document not found')
    if (method === 'GET') {
      const found = await pool.query(`SELECT id, title, body, updated_at FROM documents WHERE id = $1 AND user_id = $2`, [
        doc[1],
        user.id,
      ])
      if (!found.rows[0]) throw new HttpError(404, 'Document not found')
      json(res, 200, { document: found.rows[0] })
      return
    }
    if (method === 'PUT') {
      const body = await readBody(req)
      const title = String(body.title ?? '').trim()
      const text = String(body.body ?? '').trim()
      if (!title || !text) throw new HttpError(400, 'Add a title and some text')
      const updated = await pool.query(
        `UPDATE documents SET title = $3, body = $4, updated_at = now() WHERE id = $1 AND user_id = $2`,
        [doc[1], user.id, title, text],
      )
      if (!updated.rowCount) throw new HttpError(404, 'Document not found')
      json(res, 200, { ok: true })
      return
    }
    if (method === 'DELETE') {
      await pool.query(`DELETE FROM documents WHERE id = $1 AND user_id = $2`, [doc[1], user.id])
      json(res, 200, { ok: true })
      return
    }
  }

  if (method === 'POST' && (path === '/api/search' || path === '/api/ask')) {
    const body = await readBody(req)
    const question = String(body.question ?? '').trim()
    if (question.length < 2) throw new HttpError(400, 'Write a question')
    const hits = await searchDocs(pool, user.id, question)
    if (path === '/api/search') {
      json(res, 200, { hits })
      return
    }
    const drafted = await answerFrom(
      question,
      hits.map((hit) => ({ title: hit.title, passages: hit.passages })),
    )
    await pool.query(`INSERT INTO asks (id, user_id, question, answer, fallback) VALUES ($1,$2,$3,$4,$5)`, [
      randomUUID(),
      user.id,
      question.slice(0, 280),
      drafted.answer,
      drafted.fallback,
    ])
    json(res, 200, { hits, answer: drafted.answer, fallback: drafted.fallback })
    return
  }

  throw new HttpError(404, 'Not found')
}

function serveStatic(pathname: string, res: import('node:http').ServerResponse) {
  const safe = normalize(pathname).replace(/^(\.\.[/\\])+/, '')
  let file = join(DIST, safe === '/' ? 'index.html' : safe)
  if (!file.startsWith(DIST)) {
    res.writeHead(403)
    res.end()
    return
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, 'index.html')
  if (!existsSync(file)) {
    res.writeHead(404)
    res.end('Build the client first')
    return
  }
  res.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' })
  res.end(readFileSync(file))
}

export default server

if (!process.env.VERCEL) {
  server.listen(PORT, () => {
    console.log(`Khoj API on http://localhost:${PORT}`)
  })
}
