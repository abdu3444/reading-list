// Pagination - previous/next buttons; the number of pages comes from the
// total that the server sent in X-Total-Count
function Pagination({ page, limit, total, onPageChange }) {
  const pages = Math.max(1, Math.ceil(total / limit))
  if (total === 0) return null

  const first = (page - 1) * limit + 1
  const last = Math.min(page * limit, total)

  return (
    <div className="pagination">
      <button disabled={page <= 1} onClick={() => onPageChange(page - 1)}>‹ Previous</button>
      <span>
        Page {page} of {pages} · books {first}–{last} of {total}
      </span>
      <button disabled={page >= pages} onClick={() => onPageChange(page + 1)}>Next ›</button>
    </div>
  )
}

export default Pagination
