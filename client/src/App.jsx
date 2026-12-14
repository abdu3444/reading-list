import { useEffect, useState } from 'react'
import { getBooks } from './api/books.js'
import BookList from './components/BookList.jsx'
import Filters from './components/Filters.jsx'

const EMPTY_FILTERS = { q: '', genre: '', read: '', sort: '', order: 'asc' }

function App() {
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filters, setFilters] = useState(EMPTY_FILTERS)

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
  }, [filters])

  return (
    <div className="container">
      <h1>Reading List</h1>
      <Filters value={filters} onChange={setFilters} />
      {loading && <p>Loading books...</p>}
      {error && <p className="error">Error: {error}</p>}
      {!loading && !error && books.length === 0 && <p>No books found.</p>}
      {!loading && !error && books.length > 0 && <BookList books={books} />}
    </div>
  )
}

export default App
