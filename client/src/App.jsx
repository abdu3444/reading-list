import { useEffect, useState } from 'react'
import { getBooks, createBook, replaceBook } from './api/books.js'
import BookList from './components/BookList.jsx'
import Filters from './components/Filters.jsx'
import BookForm from './components/BookForm.jsx'

const EMPTY_FILTERS = { q: '', genre: '', read: '', sort: '', order: 'asc' }

function App() {
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [reloadKey, setReloadKey] = useState(0)     // increase to load the list again
  const [editing, setEditing] = useState(null)      // the book being edited, or null

  const reload = () => setReloadKey((k) => k + 1)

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

  return (
    <div className="container">
      <h1>Reading List</h1>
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
      {loading && <p>Loading books...</p>}
      {error && <p className="error">Error: {error}</p>}
      {!loading && !error && books.length === 0 && <p>No books found.</p>}
      {!loading && !error && books.length > 0 && <BookList books={books} onEdit={setEditing} />}
    </div>
  )
}

export default App
