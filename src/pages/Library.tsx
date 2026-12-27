import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'

type Doc = { id: string; title: string; preview: string }
type Hit = { id: string; title: string; passages: string[] }

export default function Library() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [docs, setDocs] = useState<Doc[]>([])
  const [active, setActive] = useState<{ id: string; title: string; body: string } | null>(null)
  const [question, setQuestion] = useState('')
  const [hits, setHits] = useState<Hit[]>([])
  const [answer, setAnswer] = useState('')
  const [error, setError] = useState('')

  async function load() {
    const me = await api<{ user: { name: string } | null }>('/api/me')
    if (!me.user) {
      navigate('/login')
      return
    }
    setName(me.user.name)
    const body = await api<{ documents: Doc[] }>('/api/docs')
    setDocs(body.documents)
  }

  useEffect(() => {
    load().catch((err: Error) => setError(err.message))
  }, [])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    setError('')
    try {
      if (active?.id) {
        await api(`/api/docs/${active.id}`, {
          method: 'PUT',
          body: JSON.stringify({ title: data.get('title'), body: data.get('body') }),
        })
      } else {
        await api('/api/docs', {
          method: 'POST',
          body: JSON.stringify({ title: data.get('title'), body: data.get('body') }),
        })
        form.reset()
      }
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save')
    }
  }

  async function ask(event: FormEvent) {
    event.preventDefault()
    setError('')
    setAnswer('')
    try {
      const body = await api<{ hits: Hit[]; answer: string | null; fallback: boolean }>('/api/ask', {
        method: 'POST',
        body: JSON.stringify({ question }),
      })
      setHits(body.hits)
      setAnswer(
        body.answer ??
          (body.hits.length ? 'No model answer. These passages matched.' : 'Nothing in your notes matched.'),
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not search')
    }
  }

  return (
    <div className="desk">
      <aside>
        <Link to="/" className="mark">
          Khoj
        </Link>
        <p>{name}</p>
        <button
          className="text-btn"
          type="button"
          onClick={async () => {
            await api('/api/logout', { method: 'POST' })
            navigate('/')
          }}
        >
          Sign out
        </button>
        <ul className="docs">
          {docs.map((doc) => (
            <li key={doc.id}>
              <button
                className="text-btn"
                type="button"
                onClick={async () => {
                  const body = await api<{ document: { id: string; title: string; body: string } }>(`/api/docs/${doc.id}`)
                  setActive(body.document)
                }}
              >
                {doc.title}
              </button>
            </li>
          ))}
        </ul>
      </aside>
      <main>
        <p className="eyebrow">Library</p>
        <h1>Find it in your notes</h1>
        <form className="ask" onSubmit={ask}>
          <label>
            Question
            <input value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="When can a guest get a refund?" />
          </label>
          <button className="btn primary" type="submit" disabled={question.trim().length < 2}>
            Ask
          </button>
        </form>
        {answer ? <p className="answer">{answer}</p> : null}
        {hits.map((hit) => (
          <article key={hit.id} className="hit">
            <h2>{hit.title}</h2>
            {hit.passages.map((passage) => (
              <p key={passage}>{passage}</p>
            ))}
          </article>
        ))}
        {error ? <p className="error">{error}</p> : null}
        <form className="stack editor" onSubmit={save} key={active?.id ?? 'new'}>
          <h2>{active ? 'Edit note' : 'New note'}</h2>
          <label>
            Or open a text file
            <input
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              onChange={async (event) => {
                const file = event.target.files?.[0]
                if (!file) return
                const text = await file.text()
                setActive({ id: '', title: file.name.replace(/\.(txt|md)$/i, ''), body: text.slice(0, 80_000) })
              }}
            />
          </label>
          <label>
            Title
            <input name="title" required defaultValue={active?.title ?? ''} />
          </label>
          <label>
            Text
            <textarea name="body" required rows={8} defaultValue={active?.body ?? ''} />
          </label>
          <div className="actions">
            <button className="btn primary" type="submit">
              Save
            </button>
            {active ? (
              <button className="btn" type="button" onClick={() => setActive(null)}>
                New note
              </button>
            ) : null}
            {active?.id ? (
              <button
                className="btn"
                type="button"
                onClick={async () => {
                  await api(`/api/docs/${active.id}`, { method: 'DELETE' })
                  setActive(null)
                  await load()
                }}
              >
                Delete
              </button>
            ) : null}
          </div>
        </form>
      </main>
    </div>
  )
}
