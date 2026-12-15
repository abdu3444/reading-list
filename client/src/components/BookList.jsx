// BookList - shows the books; actions are passed in as props
// canChange(book): only the owner or an admin gets the action controls
function BookList({ books, busyId, onEdit, onToggleRead, onRate, onDelete, onTagClick, canChange }) {
  return (
    <ul className="book-list">
      {books.map((book) => {
        const busy = busyId === book.id
        const mine = canChange(book)
        return (
          <li key={book.id} className="book">
            <div className="book-main">
              <strong>{book.title}</strong> <span className="muted">by {book.author.name}</span>
              <div className="muted">
                {book.year} · {book.genre} · {book.read ? 'read' : 'not read'}
                {book.rating !== null && ` · ${'★'.repeat(book.rating)}`}
              </div>
              {book.tags.length > 0 && (
                <div className="tags">
                  {book.tags.map((tag) => (
                    <button key={tag} className="chip" onClick={() => onTagClick(tag)}>#{tag}</button>
                  ))}
                </div>
              )}
            </div>
            {mine && <div className="book-actions">
              <label>
                <input
                  type="checkbox"
                  checked={book.read}
                  disabled={busy}
                  onChange={() => onToggleRead(book)}
                />{' '}
                read
              </label>
              <select
                value={book.rating ?? ''}
                disabled={busy || !book.read}
                onChange={(e) => onRate(book, e.target.value === '' ? null : Number(e.target.value))}
              >
                <option value="">no rating</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>{n} ★</option>
                ))}
              </select>
              <button disabled={busy} onClick={() => onEdit(book)}>Edit</button>
              <button disabled={busy} onClick={() => onDelete(book)}>Delete</button>
            </div>}
          </li>
        )
      })}
    </ul>
  )
}

export default BookList
