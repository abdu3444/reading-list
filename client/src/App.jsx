import { useEffect, useState } from 'react'
import { getBooks, getStats, createBook, replaceBook, updateBook, deleteBook } from './api/books.js'
import BookList from './components/BookList.jsx'
import Filters from './components/Filters.jsx'
import BookForm from './components/BookForm.jsx'
import StatsPanel from './components/StatsPanel.jsx'

const EMPTY_FILTERS = { q: '', genre: '', read: '', sort: '', order: 'asc' }

function App() {
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [reloadKey, setReloadKey] = useState(0)     // increase to load the list again
  const [editing, setEditing] = useState(null)      // the book being edited, or null

  const [stats, setStats] = useState(null)
  const [statsError, setStatsError] = useState(null)
  const [busyId, setBusyId] = useState(null)         // book with a request in progress
  const [actionError, setActionError] = useState(null)

  const reload = () => setReloadKey((k) => k + 1)

  // runs one PATCH/DELETE request for a book and shows the server's error if it fails
  async function runAction(book, request) {
    setBusyId(book.id)
    setActionError(null)
    try {
      await request()
      reload()
    } catch (err) {
      setActionError(err.message)
    } finally {
      setBusyId(null)
    }
  }

  const handleToggleRead = (book) =>
    // a book that becomes "not read" cannot keep its rating
    runAction(book, () =>
      updateBook(book.id, book.read ? { read: false, rating: null } : { read: true }),
    )

  const handleRate = (book, rating) => runAction(book, () => updateBook(book.id, { rating }))

  const handleDelete = (book) => {
    if (!window.confirm(`Delete "${book.title}"?`)) return
    runAction(book, () => deleteBook(book.id))
  }

  // the screen changes only after the server confirms (no optimistic update)
  async function handleCreate(book) {
    await createBook(book)
    reload()
  }

  async function handleReplace(book) {
    await replaceBook(editing.id, book)
    setEditing(null)
    reload()
  }

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    getBooks(filters, controller.signal)
      .then((data) => setBooks(data))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    // cleanup: a newer filter change cancels the older request,
    // so an old response can never overwrite a newer one
    return () => controller.abort()
  }, [filters, reloadKey])

  // statistics are loaded again after every successful change (reloadKey)
  useEffect(() => {
    const controller = new AbortController()
    getStats(controller.signal)
      .then((data) => {
        setStats(data)
        setStatsError(null)
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setStatsError(err.message)
      })
    return () => controller.abort()
  }, [reloadKey])

  return (
    <div className="container">
      <h1>Reading List</h1>
      <StatsPanel stats={stats} error={statsError} />
      {editing ? (
        <BookForm
          key={editing.id}
          initialBook={editing}
          onSubmit={handleReplace}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <BookForm onSubmit={handleCreate} />
      )}
      <Filters value={filters} onChange={setFilters} />
      {actionError && <p className="error">{actionError}</p>}
      {loading && <p>Loading books...</p>}
      {error && <p className="error">Error: {error}</p>}
      {!loading && !error && books.length === 0 && <p>No books found.</p>}
      {!loading && !error && books.length > 0 && <BookList
          books={books}
          busyId={busyId}
          onEdit={setEditing}
          onToggleRead={handleToggleRead}
          onRate={handleRate}
          onDelete={handleDelete}
        />}
    </div>
  )
}

export default App
