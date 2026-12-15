// NewBookPage - only reachable through ProtectedRoute
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import BookForm from '../components/BookForm.jsx'
import { createBook } from '../api/books.js'
import { getAuthors } from '../api/authors.js'

function NewBookPage() {
  const navigate = useNavigate()
  const [authors, setAuthors] = useState([])
  const [error, setError] = useState(null)

  useEffect(() => {
    const controller = new AbortController()
    getAuthors(controller.signal)
      .then(setAuthors)
      .catch((err) => err.name !== 'AbortError' && setError(err.message))
    return () => controller.abort()
  }, [])

  // BookForm shows the server's error message when this throws
  async function handleCreate(book) {
    await createBook(book)
    navigate('/')
  }

  return (
    <>
      <h2>Add a book</h2>
      {error && <p className="error">{error}</p>}
      <BookForm authors={authors} onSubmit={handleCreate} onCancel={() => navigate('/')} />
    </>
  )
}

export default NewBookPage
