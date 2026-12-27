import { Link } from 'react-router-dom'

export default function Home() {
  return (
    <main className="home">
      <header>
        <span className="mark">Khoj</span>
        <Link className="btn" to="/login">
          Sign in
        </Link>
      </header>
      <section className="hero">
        <div className="hero-copy">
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
        </div>
        <aside className="preview" aria-hidden="true">
          <div className="bar">When can a guest get a refund?</div>
          <article>
            <small>Refunds</small>
            <p>A guest can cancel up to 24 hours before the session and get the fee back.</p>
          </article>
          <article>
            <small>Studio hours</small>
            <p>The studio is open Monday to Saturday, 10:00 to 18:00. Sunday is closed.</p>
          </article>
        </aside>
      </section>
    </main>
  )
}
