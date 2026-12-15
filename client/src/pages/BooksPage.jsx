import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getBooks, getStats, replaceBook, updateBook, deleteBook } from '../api/books.js'
import { useAuth } from '../auth/AuthContext.jsx'
import BookList from '../components/BookList.jsx'
import Filters from '../components/Filters.jsx'
import BookForm from '../components/BookForm.jsx'
import StatsPanel from '../components/StatsPanel.jsx'
import Pagination from '../components/Pagination.jsx'
import { getAuthors } from '../api/authors.js'

const EMPTY_FILTERS = { q: '', author: '', tag: '', genre: '', read: '', sort: '', order: 'asc' }
const PAGE_SIZE = 5

// the home page: everyone can browse, logged-in users see their actions
function BooksPage() {
  const { user, canChange } = useAuth()
  const [books, setBooks] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [authors, setAuthors] = useState([])
  const [reloadKey, setReloadKey] = useState(0)     // increase to load the list again
  const [editing, setEditing] = useState(null)      // the book being edited, or null

  const [stats, setStats] = useState(null)
  const [statsError, setStatsError] = useState(null)
  const [busyId, setBusyId] = useState(null)         // book with a request in progress
  const [actionError, setActionError] = useState(null)

  const reload = () => setReloadKey((k) => k + 1)

  // a new filter starts again from page 1
  const changeFilters = (next) => {
    setFilters(next)
    setPage(1)
  }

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

  async function handleReplace(book) {
    await replaceBook(editing.id, book)
    setEditing(null)
    reload()
  }

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)
    getBooks({ ...filters, page, limit: PAGE_SIZE }, controller.signal)
      .then(({ books, total }) => {
        // the last book of the last page was deleted: go back one page
        if (books.length === 0 && total > 0 && page > 1) {
          setPage(Math.ceil(total / PAGE_SIZE))
          return
        }
        setBooks(books)
        setTotal(total)
      })
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    // cleanup: a newer filter change cancels the older request,
    // so an old response can never overwrite a newer one
    return () => controller.abort()
  }, [filters, page, reloadKey])

  // authors for the form and the filter; the book counts change after edits
  useEffect(() => {
    const controller = new AbortController()
    getAuthors(controller.signal)
      .then(setAuthors)
      .catch((err) => {
        if (err.name !== 'AbortError') setActionError(`Authors: ${err.message}`)
      })
    return () => controller.abort()
  }, [reloadKey])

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
    <div className="books-page">
      <StatsPanel stats={stats} error={statsError} />
      {editing ? (
        <BookForm
          key={editing.id}
          initialBook={editing}
          authors={authors}
          onSubmit={handleReplace}
          onCancel={() => setEditing(null)}
        />
      ) : (
        <p>
          {user ? <Link to="/books/new">+ Add a book</Link> : <><Link to="/login">Log in</Link> to add books.</>}
        </p>
      )}
      <Filters value={filters} authors={authors} onChange={changeFilters} />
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
          canChange={canChange}
          onTagClick={(tag) => changeFilters({ ...filters, tag })}
        />}
      {!error && <Pagination page={page} limit={PAGE_SIZE} total={total} onPageChange={setPage} />}
    </div>
  )
}

export default BooksPage
