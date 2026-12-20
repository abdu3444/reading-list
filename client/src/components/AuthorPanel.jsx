// AuthorPanel - every user may add an author; only an administrator sees the
// buttons to rename or delete one (the server checks the same rule and answers 403).
// The list only changes after the server confirms; a 409 shows the server's message.
import { useState } from 'react'
import { createAuthor, deleteAuthor, updateAuthor } from '../api/authors.js'
import { useAuth } from '../AuthContext.jsx'
import ErrorMessage from './ErrorMessage.jsx'

function AuthorPanel({ authors, onChanged }) {
  const { isAdmin } = useAuth()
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

  async function handleRename(author) {
    const name = window.prompt('New name for this author:', author.name)
    if (name === null || name.trim() === author.name) return
    setBusyId(author.id)
    setError(null)
    try {
      await updateAuthor(author.id, { name })
      onChanged()
    } catch (err) {
      setError(err) // 400 details, 409 duplicate name, or 403 for a non-admin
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
            {isAdmin && (
              <span className="author-actions">
                <button disabled={busyId === a.id} onClick={() => handleRename(a)}>Rename</button>
                <button disabled={busyId === a.id} onClick={() => handleDelete(a)}>Delete</button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}

export default AuthorPanel
