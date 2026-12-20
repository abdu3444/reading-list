import { useState } from 'react'
import ErrorMessage from './ErrorMessage.jsx'

const GENRES = ['fiction', 'non-fiction', 'science', 'history', 'fantasy', 'other']
const BLANK = { title: '', author: '', year: '', genre: 'other', read: false, rating: '', tags: '' }

// the book from the API has author: { id, name } and tags: [...]
function toForm(book) {
  if (!book) return BLANK
  return {
    ...book,
    author: book.author.id,
    year: String(book.year),
    rating: book.rating === null ? '' : String(book.rating),
    tags: book.tags.join(', '),
  }
}

// "Classic, space ,  " -> ['classic', 'space']
const parseTags = (text) =>
  text.split(',').map((t) => t.trim().toLowerCase()).filter((t) => t !== '')

// BookForm - used for "Add a book" (POST) and "Edit" (PUT).
// onSubmit must return a Promise; the server's error message is shown here.
function BookForm({ initialBook, authors, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => toForm(initialBook))
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)

  const set = (name) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((prev) => ({ ...prev, [name]: value }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setPending(true)
    setError(null)
    const book = {
      title: form.title,
      author: form.author === '' ? null : form.author,
      year: form.year === '' ? null : Number(form.year),
      genre: form.genre,
      read: form.read,
      rating: form.rating === '' ? null : Number(form.rating),
      tags: parseTags(form.tags),
    }
    try {
      await onSubmit(book)
      if (!initialBook) setForm(BLANK)
    } catch (err) {
      setError(err)               // message + details, e.g. duplicate book or invalid year
    } finally {
      setPending(false)
    }
  }

  return (
    <form className="book-form" onSubmit={handleSubmit}>
      <h2>{initialBook ? `Edit "${initialBook.title}"` : 'Add a book'}</h2>
      <input placeholder="Title" value={form.title} onChange={set('title')} />
      <select value={form.author} onChange={set('author')}>
        <option value="">Choose an author</option>
        {authors.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
      </select>
      <input placeholder="Year" type="number" value={form.year} onChange={set('year')} />
      <select value={form.genre} onChange={set('genre')}>
        {GENRES.map((g) => <option key={g} value={g}>{g}</option>)}
      </select>
      <label>
        <input type="checkbox" checked={form.read} onChange={set('read')} /> read
      </label>
      <select value={form.rating} onChange={set('rating')}>
        <option value="">no rating</option>
        {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} ★</option>)}
      </select>
      <input placeholder="Tags, separated by commas" value={form.tags} onChange={set('tags')} />
      <div className="form-buttons">
        <button type="submit" disabled={pending}>
          {pending ? 'Saving...' : initialBook ? 'Save changes' : 'Add book'}
        </button>
        {onCancel && <button type="button" onClick={onCancel}>Cancel</button>}
      </div>
      <ErrorMessage error={error} />
    </form>
  )
}

export default BookForm
