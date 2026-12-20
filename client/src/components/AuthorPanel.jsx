// AuthorPanel - add an author and delete authors. The list only changes after
// the server confirms; a 409 (author still has books) shows the server's message.
import { useState } from 'react'
import { createAuthor, deleteAuthor } from '../api/authors.js'
import ErrorMessage from './ErrorMessage.jsx'

function AuthorPanel({ authors, onChanged }) {
  const [name, setName] = useState('')
  const [born, setBorn] = useState('')
  const [pending, setPending] = useState(false)
  const [busyId, setBusyId] = useState(null)
  const [error, setError] = useState(null)

  async function handleAdd(e) {
    e.preventDefault()
    setPending(true)
    setError(null)
    try {
      const author = { name }
      if (born !== '') author.born = Number(born)
      await createAuthor(author)
      setName('')
      setBorn('')
      onChanged()
    } catch (err) {
      setError(err)
    } finally {
      setPending(false)
    }
  }

  async function handleDelete(author) {
    if (!window.confirm(`Delete the author "${author.name}"?`)) return
    setBusyId(author.id)
    setError(null)
    try {
      await deleteAuthor(author.id)
      onChanged()
    } catch (err) {
      setError(err) // e.g. 409: the author still has books
    } finally {
      setBusyId(null)
    }
  }

  return (
    <details className="author-panel">
      <summary>Authors ({authors.length})</summary>
      <form className="author-form" onSubmit={handleAdd}>
        <input placeholder="Author name" value={name} onChange={(e) => setName(e.target.value)} />
        <input placeholder="Born (optional)" type="number" value={born} onChange={(e) => setBorn(e.target.value)} />
        <button type="submit" disabled={pending}>{pending ? 'Adding...' : 'Add author'}</button>
      </form>
      <ErrorMessage error={error} />
      <ul className="author-list">
        {authors.map((a) => (
          <li key={a.id}>
            {a.name}{a.born ? ` (${a.born})` : ''}
            <button disabled={busyId === a.id} onClick={() => handleDelete(a)}>Delete</button>
          </li>
        ))}
      </ul>
    </details>
  )
}

export default AuthorPanel
