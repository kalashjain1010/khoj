import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <main className="home">
      <header>
        <span className="mark">Khoj</span>
        <Link to="/login">Sign in</Link>
      </header>
      <p className="eyebrow">Private search</p>
      <h1>Ask the notes you already wrote.</h1>
      <p className="lede">
        Khoj searches only your documents. A match comes back as a passage. If a model is on, it may
        summarize those passages. It cannot cite a note you do not have.
      </p>
      <div className="actions">
        <Link className="btn primary" to="/login">
          Use demo login
        </Link>
      </div>
    </main>
  )
}
