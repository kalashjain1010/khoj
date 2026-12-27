import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'

export default function Login() {
  const navigate = useNavigate()
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [error, setError] = useState('')

  async function enter(email: string, password: string) {
    await api('/api/login', { method: 'POST', body: JSON.stringify({ email, password }) })
    navigate('/app')
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setError('')
    try {
      if (mode === 'in') await enter(String(data.get('email')), String(data.get('password')))
      else {
        await api('/api/signup', {
          method: 'POST',
          body: JSON.stringify({
            email: data.get('email'),
            password: data.get('password'),
            name: data.get('name'),
          }),
        })
        navigate('/app')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in')
    }
  }

  return (
    <main className="auth">
      <Link to="/" className="mark">
        Khoj
      </Link>
      <h1>{mode === 'in' ? 'Sign in' : 'Create a library'}</h1>
      <p className="muted">Demo library: Nia. No signup needed.</p>
      {mode === 'in' ? (
        <button
          className="btn primary"
          type="button"
          onClick={() => enter('nia@khoj.local', 'khoj-demo').catch((err: Error) => setError(err.message))}
        >
          Use demo login
        </button>
      ) : null}
      <form className="stack" onSubmit={submit}>
        {mode === 'up' ? (
          <label>
            Name
            <input name="name" required />
          </label>
        ) : null}
        <label>
          Email
          <input name="email" type="email" required defaultValue={mode === 'in' ? 'nia@khoj.local' : ''} />
        </label>
        <label>
          Password
          <input name="password" type="password" required defaultValue={mode === 'in' ? 'khoj-demo' : ''} />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button className="btn primary" type="submit">
          {mode === 'in' ? 'Sign in' : 'Create library'}
        </button>
      </form>
      <button className="text-btn" type="button" onClick={() => setMode(mode === 'in' ? 'up' : 'in')}>
        {mode === 'in' ? 'Need a library? Create one' : 'Already have one? Sign in'}
      </button>
    </main>
  )
}
